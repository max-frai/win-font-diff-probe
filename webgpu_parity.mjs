export const WEBGPU_PARITY_EVAL = `async () => {
  const out = {
    ua: navigator.userAgent,
    platform: navigator.platform,
    dpr: window.devicePixelRatio,
    hasGpu: !!navigator.gpu,
  };
  if (!navigator.gpu) return out;

  out.preferredCanvasFormat = navigator.gpu.getPreferredCanvasFormat();
  out.wgslLanguageFeatures = [...navigator.gpu.wgslLanguageFeatures].sort();

  // 1. Adapter matrix
  out.adapters = {};
  for (const [k, opts] of Object.entries({
    default: undefined,
    highPerf: { powerPreference: "high-performance" },
    lowPower: { powerPreference: "low-power" },
    compat: { featureLevel: "compatibility" },
    fb: { forceFallbackAdapter: true },
    fbLow: { forceFallbackAdapter: true, powerPreference: "low-power" },
    fbHigh: { forceFallbackAdapter: true, powerPreference: "high-performance" },
    fbCompat: { forceFallbackAdapter: true, featureLevel: "compatibility" },
    xr: { xrCompatible: true },
  })) {
    const t0 = performance.now();
    try {
      const a = await navigator.gpu.requestAdapter(opts);
      const dt = +(performance.now() - t0).toFixed(2);
      if (!a) { out.adapters[k] = { present: false, ms: dt }; continue; }
      out.adapters[k] = {
        present: true,
        ms: dt,
        info: {
          vendor: a.info.vendor,
          architecture: a.info.architecture,
          device: a.info.device,
          description: a.info.description,
          subgroupMinSize: a.info.subgroupMinSize,
          subgroupMaxSize: a.info.subgroupMaxSize,
          isFallbackAdapter: a.info.isFallbackAdapter,
          subgroupMatrixConfigsLen: a.info.subgroupMatrixConfigs ? a.info.subgroupMatrixConfigs.length : null,
        },
        featuresCount: a.features.size,
      };
    } catch (e) {
      out.adapters[k] = { error: String(e) };
    }
  }

  // Pick main adapter (default, or fallback if Win25 runner only has WARP)
  const mainAdapter = (await navigator.gpu.requestAdapter()) || (await navigator.gpu.requestAdapter({ forceFallbackAdapter: true }));
  if (!mainAdapter) return out;

  out.mainFeatures = [...mainAdapter.features].sort();
  const lim = {};
  for (const k in mainAdapter.limits) lim[k] = mainAdapter.limits[k];
  out.mainLimits = lim;

  // 2. Prototypes & descriptors
  out.protos = {
    gpuProtoKeys: Object.getOwnPropertyNames(GPU.prototype).sort(),
    adapterProtoKeys: Object.getOwnPropertyNames(GPUAdapter.prototype).sort(),
    adapterInfoProtoKeys: Object.getOwnPropertyNames(GPUAdapterInfo.prototype).sort(),
    deviceProtoKeys: Object.getOwnPropertyNames(GPUDevice.prototype).sort(),
    canvasCtxProtoKeys: Object.getOwnPropertyNames(GPUCanvasContext.prototype).sort(),
    infoVendorGetter: Object.getOwnPropertyDescriptor(GPUAdapterInfo.prototype, "vendor")?.get?.toString() || null,
  };

  // 3. Create device and inspect device.adapterInfo + math + render + errors
  const dev = await mainAdapter.requestDevice();
  out.deviceAdapterInfo = dev.adapterInfo ? {
    vendor: dev.adapterInfo.vendor,
    architecture: dev.adapterInfo.architecture,
    device: dev.adapterInfo.device,
    description: dev.adapterInfo.description,
    subgroupMinSize: dev.adapterInfo.subgroupMinSize,
    subgroupMaxSize: dev.adapterInfo.subgroupMaxSize,
    isFallbackAdapter: dev.adapterInfo.isFallbackAdapter,
  } : null;

  // 3a. Exact compute-f32 (same as real_win11_intel_46a3.json)
  {
    const buf = dev.createBuffer({ size: 64, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const rb = dev.createBuffer({ size: 64, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    const mod = dev.createShaderModule({ code: \`
      @group(0) @binding(0) var<storage,read_write> values:array<u32>;
      @compute @workgroup_size(1) fn main(@builtin(global_invocation_id) id:vec3u){
        let x=f32(id.x%16u+1u);
        values[id.x]=bitcast<u32>(sin(x)+sqrt(x*.25));
      }
    \` });
    const pipe = dev.createComputePipeline({ layout: "auto", compute: { module: mod, entryPoint: "main" } });
    const bg = dev.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: buf } }] });
    const enc = dev.createCommandEncoder();
    const pass = enc.beginComputePass();
    pass.setPipeline(pipe); pass.setBindGroup(0, bg); pass.dispatchWorkgroups(16); pass.end();
    enc.copyBufferToBuffer(buf, 0, rb, 0, 64);
    dev.queue.submit([enc.finish()]);
    await rb.mapAsync(GPUMapMode.READ);
    out.computeF32 = [...new Uint32Array(rb.getMappedRange())];
    rb.unmap();
  }

  // 3b. Extended WGSL math, subnormals/FTZ, NaN, Inf, transcendentals, dp4a
  {
    const buf = dev.createBuffer({ size: 128, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const rb = dev.createBuffer({ size: 128, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    const mod = dev.createShaderModule({ code: \`
      @group(0) @binding(0) var<storage,read_write> o:array<u32>;
      @compute @workgroup_size(1) fn main() {
        let zero = bitcast<f32>(0u);
        let negz = bitcast<f32>(0x80000000u);
        let tiny = bitcast<f32>(1u);
        o[0]  = bitcast<u32>(tiny * 1.0);
        o[1]  = bitcast<u32>(tiny + tiny);
        o[2]  = bitcast<u32>(1.0 / zero);
        o[3]  = bitcast<u32>(zero / zero);
        o[4]  = bitcast<u32>(sqrt(-1.0));
        o[5]  = bitcast<u32>(negz * 1.0);
        o[6]  = bitcast<u32>(sin(0.7));
        o[7]  = bitcast<u32>(cos(0.7));
        o[8]  = bitcast<u32>(sin(1000.0));
        o[9]  = bitcast<u32>(cos(1000.0));
        o[10] = bitcast<u32>(tan(1.0));
        o[11] = bitcast<u32>(asin(0.3));
        o[12] = bitcast<u32>(acos(0.3));
        o[13] = bitcast<u32>(atan(0.7));
        o[14] = bitcast<u32>(atan2(0.5, 1.2));
        o[15] = bitcast<u32>(atan2(0.0, negz));
        o[16] = bitcast<u32>(exp(10.0));
        o[17] = bitcast<u32>(exp2(-1.5));
        o[18] = bitcast<u32>(log(0.1));
        o[19] = bitcast<u32>(log2(3.0));
        o[20] = bitcast<u32>(pow(2.1, 1.3));
        o[21] = bitcast<u32>(inverseSqrt(2.0));
        o[22] = bitcast<u32>(fma(1.1, 2.2, 3.3));
        o[23] = bitcast<u32>(sinh(1.5));
        o[24] = bitcast<u32>(cosh(1.5));
        o[25] = bitcast<u32>(tanh(2.5));
        o[26] = bitcast<u32>(dot4I8Packed(0x01020304u, 0x05060708u));
        o[27] = bitcast<u32>(dot4U8Packed(0xFF020304u, 0x05060708u));
        o[28] = bitcast<u32>(smoothstep(0.1, 0.9, 0.37));
        o[29] = bitcast<u32>(mix(1.25, 3.75, 0.33333334));
        o[30] = bitcast<u32>(fract(-1.3));
        o[31] = bitcast<u32>(round(2.5));
      }
    \` });
    const pipe = dev.createComputePipeline({ layout: "auto", compute: { module: mod, entryPoint: "main" } });
    const bg = dev.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: buf } }] });
    const enc = dev.createCommandEncoder();
    const pass = enc.beginComputePass();
    pass.setPipeline(pipe); pass.setBindGroup(0, bg); pass.dispatchWorkgroups(1); pass.end();
    enc.copyBufferToBuffer(buf, 0, rb, 0, 128);
    dev.queue.submit([enc.finish()]);
    await rb.mapAsync(GPUMapMode.READ);
    out.specialMath = [...new Uint32Array(rb.getMappedRange())];
    rb.unmap();
  }

  // 3c. WebGPU 16x16 triangle render + MSAA 4x resolve + readback
  {
    const W = 16, H = 16;
    const msTex = dev.createTexture({ size: [W, H], sampleCount: 4, format: "rgba8unorm", usage: GPUTextureUsage.RENDER_ATTACHMENT });
    const resTex = dev.createTexture({ size: [W, H], format: "rgba8unorm", usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    const mod = dev.createShaderModule({ code: \`
      struct VOut { @builtin(position) pos: vec4f, @location(0) col: vec4f };
      @vertex fn vs(@builtin(vertex_index) i: u32) -> VOut {
        var pts = array<vec2f, 3>(vec2f(-0.73, -0.61), vec2f(0.81, -0.49), vec2f(0.11, 0.77));
        var cols = array<vec4f, 3>(vec4f(1.0, 0.2, 0.1, 1.0), vec4f(0.1, 0.9, 0.2, 1.0), vec4f(0.2, 0.3, 1.0, 1.0));
        return VOut(vec4f(pts[i], 0.0, 1.0), cols[i]);
      }
      @fragment fn fs(v: VOut) -> @location(0) vec4f { return v.col; }
    \` });
    const pipe = dev.createRenderPipeline({
      layout: "auto",
      vertex: { module: mod, entryPoint: "vs" },
      fragment: { module: mod, entryPoint: "fs", targets: [{ format: "rgba8unorm" }] },
      multisample: { count: 4 },
    });
    const rb = dev.createBuffer({ size: 256 * H, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    const enc = dev.createCommandEncoder();
    const pass = enc.beginRenderPass({
      colorAttachments: [{
        view: msTex.createView(),
        resolveTarget: resTex.createView(),
        clearValue: { r: 0.05, g: 0.1, b: 0.15, a: 1 },
        loadOp: "clear",
        storeOp: "discard",
      }],
    });
    pass.setPipeline(pipe); pass.draw(3); pass.end();
    enc.copyTextureToBuffer({ texture: resTex }, { buffer: rb, bytesPerRow: 256 }, [W, H]);
    dev.queue.submit([enc.finish()]);
    await rb.mapAsync(GPUMapMode.READ);
    const raw = new Uint8Array(rb.getMappedRange());
    const px = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W * 4; x++) px.push(raw[y * 256 + x]);
    rb.unmap();
    // Digest + first 64 bytes
    let h = 2166136261;
    for (const b of px) { h ^= b; h = Math.imul(h, 16777619) >>> 0; }
    out.renderMsaa4 = { fnv1a: h.toString(16).padStart(8, "0"), sample: px.slice(0, 64), mid: px.slice(512, 576) };
  }

  // 3d. copyExternalImageToTexture from Canvas2D
  {
    const c = document.createElement("canvas"); c.width = 16; c.height = 16;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#123456"; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = "#fedcba"; ctx.fillRect(4, 4, 8, 8);
    const tex = dev.createTexture({ size: [16, 16], format: "rgba8unorm", usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.COPY_SRC | GPUTextureUsage.RENDER_ATTACHMENT });
    dev.queue.copyExternalImageToTexture({ source: c }, { texture: tex }, [16, 16]);
    const rb = dev.createBuffer({ size: 256 * 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    const enc = dev.createCommandEncoder();
    enc.copyTextureToBuffer({ texture: tex }, { buffer: rb, bytesPerRow: 256 }, [16, 16]);
    dev.queue.submit([enc.finish()]);
    await rb.mapAsync(GPUMapMode.READ);
    const raw = new Uint8Array(rb.getMappedRange());
    out.copyExtCanvas = { p0: [...raw.slice(0, 4)], p4_4: [...raw.slice(4 * 256 + 16, 4 * 256 + 20)] };
    rb.unmap();
  }

  // 3e. Validation & compile error wording
  {
    dev.pushErrorScope("validation");
    dev.createBuffer({ size: 16, usage: 0 });
    const e1 = await dev.popErrorScope();
    const badMod = dev.createShaderModule({ code: "@compute @workgroup_size(1) fn main() { let x: u32 = 1.5; }" });
    const ci = await badMod.getCompilationInfo();
    let unFeatErr = null;
    try {
      const ax = (await navigator.gpu.requestAdapter()) || (await navigator.gpu.requestAdapter({ forceFallbackAdapter: true }));
      await ax.requestDevice({ requiredFeatures: ["nonexistent-feature-xyz"] });
    } catch (e) { unFeatErr = String(e); }
    let consumedErr = null;
    try { await mainAdapter.requestDevice(); } catch (e) { consumedErr = String(e); }
    out.errors = {
      zeroUsage: e1 ? { name: e1.constructor.name, msg: e1.message } : null,
      compileMsg: ci.messages.map(m => ({ type: m.type, line: m.lineNum, msg: m.message })),
      unFeatErr,
      consumedErr,
    };
  }
  dev.destroy();

  // 4. Optional features: shader-f16, subgroups, timestamp-query
  if (mainAdapter.features.has("shader-f16")) {
    try {
      const af = (await navigator.gpu.requestAdapter()) || (await navigator.gpu.requestAdapter({ forceFallbackAdapter: true }));
      const df = await af.requestDevice({ requiredFeatures: ["shader-f16"] });
      const buf = df.createBuffer({ size: 32, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
      const rb = df.createBuffer({ size: 32, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
      const mod = df.createShaderModule({ code: \`
        enable f16;
        @group(0) @binding(0) var<storage,read_write> o:array<u32>;
        @compute @workgroup_size(1) fn main() {
          o[0] = bitcast<u32>(f32(sin(0.7h)));
          o[1] = bitcast<u32>(f32(cos(0.7h)));
          o[2] = bitcast<u32>(f32(exp2(-1.5h)));
          o[3] = bitcast<u32>(f32(fma(1.1h, 2.2h, 3.3h)));
        }
      \` });
      const pipe = df.createComputePipeline({ layout: "auto", compute: { module: mod, entryPoint: "main" } });
      const bg = df.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: buf } }] });
      const enc = df.createCommandEncoder();
      const pass = enc.beginComputePass(); pass.setPipeline(pipe); pass.setBindGroup(0, bg); pass.dispatchWorkgroups(1); pass.end();
      enc.copyBufferToBuffer(buf, 0, rb, 0, 32);
      df.queue.submit([enc.finish()]);
      await rb.mapAsync(GPUMapMode.READ);
      out.f16Math = [...new Uint32Array(rb.getMappedRange()).slice(0, 4)];
      rb.unmap();
      df.destroy();
    } catch (e) { out.f16Math = { error: String(e) }; }
  }

  if (mainAdapter.features.has("subgroups")) {
    try {
      const asg = (await navigator.gpu.requestAdapter()) || (await navigator.gpu.requestAdapter({ forceFallbackAdapter: true }));
      const dsg = await asg.requestDevice({ requiredFeatures: ["subgroups"] });
      out.subgroups = {};
      for (const wg of [8, 16, 32, 64]) {
        const buf = dsg.createBuffer({ size: 64, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
        const rb = dsg.createBuffer({ size: 64, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
        const mod = dsg.createShaderModule({ code: \`
          enable subgroups;
          @group(0) @binding(0) var<storage,read_write> o:array<u32>;
          @compute @workgroup_size(\${wg}) fn main(@builtin(subgroup_size) sgs:u32, @builtin(local_invocation_index) li:u32) {
            let s = subgroupAdd(1u);
            let b = subgroupBallot(li % 2u == 0u);
            let sh = subgroupShuffleXor(li, 1u);
            if (li == 0u) { o[0] = sgs; o[1] = s; o[2] = b.x; o[3] = sh; }
          }
        \` });
        const pipe = dsg.createComputePipeline({ layout: "auto", compute: { module: mod, entryPoint: "main" } });
        const bg = dsg.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: buf } }] });
        const enc = dsg.createCommandEncoder();
        const pass = enc.beginComputePass(); pass.setPipeline(pipe); pass.setBindGroup(0, bg); pass.dispatchWorkgroups(1); pass.end();
        enc.copyBufferToBuffer(buf, 0, rb, 0, 64);
        dsg.queue.submit([enc.finish()]);
        await rb.mapAsync(GPUMapMode.READ);
        out.subgroups["wg" + wg] = [...new Uint32Array(rb.getMappedRange()).slice(0, 4)];
        rb.unmap();
      }
      dsg.destroy();
    } catch (e) { out.subgroups = { error: String(e) }; }
  }

  if (mainAdapter.features.has("timestamp-query")) {
    try {
      const ats = (await navigator.gpu.requestAdapter()) || (await navigator.gpu.requestAdapter({ forceFallbackAdapter: true }));
      const dts = await ats.requestDevice({ requiredFeatures: ["timestamp-query"] });
      const qs = dts.createQuerySet({ type: "timestamp", count: 4 });
      const rb = dts.createBuffer({ size: 32, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
      const mb = dts.createBuffer({ size: 32, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
      const sb = dts.createBuffer({ size: 256, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
      const mod = dts.createShaderModule({ code: \`
        @group(0) @binding(0) var<storage,read_write> o:array<u32>;
        @compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3u) {
          var v = id.x;
          for (var i = 0u; i < 2000u; i++) { v = v * 1664525u + 1013904223u; }
          o[id.x % 64u] = v;
        }
      \` });
      const pipe = dts.createComputePipeline({ layout: "auto", compute: { module: mod, entryPoint: "main" } });
      const bg = dts.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: sb } }] });
      const enc = dts.createCommandEncoder();
      const p1 = enc.beginComputePass({ timestampWrites: { querySet: qs, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 } });
      p1.end();
      const p2 = enc.beginComputePass({ timestampWrites: { querySet: qs, beginningOfPassWriteIndex: 2, endOfPassWriteIndex: 3 } });
      p2.setPipeline(pipe); p2.setBindGroup(0, bg); p2.dispatchWorkgroups(64); p2.end();
      enc.resolveQuerySet(qs, 0, 4, rb, 0);
      enc.copyBufferToBuffer(rb, 0, mb, 0, 32);
      dts.queue.submit([enc.finish()]);
      await mb.mapAsync(GPUMapMode.READ);
      const ts = [...new BigUint64Array(mb.getMappedRange())].map(String);
      mb.unmap();
      out.timestamp = {
        raw: ts,
        emptyDelta: (BigInt(ts[1]) - BigInt(ts[0])).toString(),
        workDelta: (BigInt(ts[3]) - BigInt(ts[2])).toString(),
        mod1000: ts.map(x => (BigInt(x) % 1000n).toString()),
      };
      dts.destroy();
    } catch (e) { out.timestamp = { error: String(e) }; }
  }

  // 5. WebGL2 cross-check
  try {
    const c2 = document.createElement("canvas"); c2.width = 64; c2.height = 64;
    const gl = c2.getContext("webgl2", { antialias: true });
    if (gl) {
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      const ds = gl.getExtension("WEBGL_debug_shaders");
      const vs = gl.createShader(gl.VERTEX_SHADER);
      gl.shaderSource(vs, "#version 300 es\\nin vec2 p; void main(){ gl_Position=vec4(p,0.0,1.0); }");
      gl.compileShader(vs);
      const fs = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(fs, "#version 300 es\\nprecision highp float; out vec4 c; void main(){ c=vec4(0.25,0.5,0.75,1.0); }");
      gl.compileShader(fs);
      out.webgl2 = {
        unmaskedVendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : null,
        unmaskedRenderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null,
        maxSamples: gl.getParameter(gl.MAX_SAMPLES),
        exts: gl.getSupportedExtensions().sort(),
        translatedFsHead: ds ? ds.getTranslatedShaderSource(fs).slice(0, 300) : null,
      };
    }
  } catch (e) { out.webgl2 = { error: String(e) }; }

  return out;
}`;
