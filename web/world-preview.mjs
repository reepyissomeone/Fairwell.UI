const DEFAULT_MAX_PARTS = 2_000;
const MAX_WORLD_COORDINATE = 1_000_000;
const CUBE_VERTICES = new Float32Array([
  -0.5,-0.5, 0.5, 0.5,-0.5, 0.5, 0.5, 0.5, 0.5, -0.5,-0.5, 0.5, 0.5, 0.5, 0.5, -0.5, 0.5, 0.5,
   0.5,-0.5,-0.5, -0.5,-0.5,-0.5, -0.5, 0.5,-0.5, 0.5,-0.5,-0.5, -0.5, 0.5,-0.5, 0.5, 0.5,-0.5,
  -0.5,-0.5,-0.5, -0.5,-0.5, 0.5, -0.5, 0.5, 0.5, -0.5,-0.5,-0.5, -0.5, 0.5, 0.5, -0.5, 0.5,-0.5,
   0.5,-0.5, 0.5, 0.5,-0.5,-0.5, 0.5, 0.5,-0.5, 0.5,-0.5, 0.5, 0.5, 0.5,-0.5, 0.5, 0.5, 0.5,
  -0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5,-0.5, -0.5, 0.5, 0.5, 0.5, 0.5,-0.5, -0.5, 0.5,-0.5,
  -0.5,-0.5,-0.5, 0.5,-0.5,-0.5, 0.5,-0.5, 0.5, -0.5,-0.5,-0.5, 0.5,-0.5, 0.5, -0.5,-0.5, 0.5
]);

function finite(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(`${label} must contain finite numbers.`);
  if (Math.abs(value) > MAX_WORLD_COORDINATE) throw new RangeError(`${label} exceeds the supported world bounds.`);
  return value;
}

function vector3(value, fallback, label) {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "object") throw new TypeError(`${label} must be a Vector3-like object.`);
  return [finite(value.X, `${label}.X`), finite(value.Y, `${label}.Y`), finite(value.Z, `${label}.Z`)];
}

/** Convert a bounded Roblox world snapshot into renderer-ready Part records. */
export function collectWorldParts(snapshot, options = {}) {
  const maxParts = options.maxParts ?? DEFAULT_MAX_PARTS;
  if (!Number.isInteger(maxParts) || maxParts < 0 || maxParts > 100_000) {
    throw new RangeError("maxParts must be an integer from 0 to 100000.");
  }
  if (!snapshot || typeof snapshot !== "object" || !Array.isArray(snapshot.roots)) {
    throw new TypeError("World snapshot must contain a roots array.");
  }
  const parts = [];
  const visit = node => {
    if (!node || typeof node !== "object") throw new TypeError("World snapshot nodes must be objects.");
    if (!Array.isArray(node.children ?? [])) throw new TypeError("World snapshot children must be an array.");
    if (node.className === "Part" || node.className === "MeshPart") {
      if (parts.length >= maxParts) return;
      const properties = node.properties ?? {};
      const size = vector3(properties.Size, [4, 1, 2], "Part size");
      if (size.some(component => component < 0)) throw new RangeError("Part size cannot be negative.");
      const positionValue = properties.Position ?? properties.CFrame?.Position;
      const position = vector3(positionValue, [0, 0, 0], "Part position");
      const colorValue = properties.Color;
      const color = colorValue ? [finite(colorValue.R, "Part color.R"), finite(colorValue.G, "Part color.G"), finite(colorValue.B, "Part color.B")] : [0.6, 0.6, 0.65];
      if (color.some(channel => channel < 0 || channel > 1)) throw new RangeError("Part color channels must be between 0 and 1.");
      const transparency = properties.Transparency ?? 0;
      if (!Number.isFinite(transparency) || transparency < 0 || transparency > 1) throw new RangeError("Part transparency must be between 0 and 1.");
      const orientation = properties.Orientation ? vector3(properties.Orientation, [0, 0, 0], "Part orientation") : [0, 0, 0];
      parts.push({
        name: typeof properties.Name === "string" ? properties.Name : node.className,
        position, size, color, alpha: 1 - transparency, orientation,
        anchored: properties.Anchored === true,
        canCollide: properties.CanCollide !== false
      });
    }
    for (const child of node.children ?? []) visit(child);
  };
  for (const root of snapshot.roots) visit(root);
  return parts;
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) || "Unknown shader compilation error.";
    gl.deleteShader(shader);
    throw new Error(message);
  }
  return shader;
}

function multiply4(a, b) {
  const out = new Float32Array(16);
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      out[column * 4 + row] = a[row] * b[column * 4] + a[4 + row] * b[column * 4 + 1] +
        a[8 + row] * b[column * 4 + 2] + a[12 + row] * b[column * 4 + 3];
    }
  }
  return out;
}

function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
  const out = new Float32Array(16);
  out[0] = f / aspect; out[5] = f; out[10] = (far + near) * nf;
  out[11] = -1; out[14] = 2 * far * near * nf;
  return out;
}

function lookAt(eye, target) {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  let length = Math.hypot(zx, zy, zz) || 1;
  zx /= length; zy /= length; zz /= length;
  let xx = -zz, xy = 0, xz = zx;
  length = Math.hypot(xx, xy, xz) || 1;
  xx /= length; xy /= length; xz /= length;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return new Float32Array([
    xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]), 1
  ]);
}

function modelMatrix(part) {
  const [rx, ry, rz] = part.orientation.map(value => value * Math.PI / 180);
  const sx = Math.sin(rx), cx = Math.cos(rx), sy = Math.sin(ry), cy = Math.cos(ry), sz = Math.sin(rz), cz = Math.cos(rz);
  const [w, h, d] = part.size, [x, y, z] = part.position;
  return new Float32Array([
    cz * cy * w, sz * cy * w, -sy * w, 0,
    (cz * sy * sx - sz * cx) * h, (sz * sy * sx + cz * cx) * h, cy * sx * h, 0,
    (cz * sy * cx + sz * sx) * d, (sz * sy * cx - cz * sx) * d, cy * cx * d, 0,
    x, y, z, 1
  ]);
}

/** Create a small WebGL Part renderer with mouse and touch orbit controls. */
export function renderWorld(snapshot, canvas, options = {}) {
  if (!canvas || typeof canvas.getContext !== "function") throw new TypeError("renderWorld requires a canvas element.");
  let parts = collectWorldParts(snapshot, options);
  const gl = canvas.getContext("webgl", { alpha: false, antialias: true, powerPreference: "low-power" });
  if (!gl) throw new Error("WebGL is unavailable in this browser.");
  const vertex = compileShader(gl, gl.VERTEX_SHADER, "attribute vec3 aPosition; uniform mat4 uMvp; void main(){ gl_Position = uMvp * vec4(aPosition, 1.0); }");
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, "precision mediump float; uniform vec4 uColor; void main(){ gl_FragColor = uColor; }");
  const program = gl.createProgram();
  gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "World renderer shader link failed.");
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, CUBE_VERTICES, gl.STATIC_DRAW);
  const positionLocation = gl.getAttribLocation(program, "aPosition");
  const matrixLocation = gl.getUniformLocation(program, "uMvp");
  const colorLocation = gl.getUniformLocation(program, "uColor");
  const camera = { yaw: 0.75, pitch: 0.55, distance: 24, target: [0, 0, 0] };
  if (parts.length) {
    const minimum = [Infinity, Infinity, Infinity], maximum = [-Infinity, -Infinity, -Infinity];
    for (const part of parts) {
      for (let axis = 0; axis < 3; axis++) {
        minimum[axis] = Math.min(minimum[axis], part.position[axis] - part.size[axis] / 2);
        maximum[axis] = Math.max(maximum[axis], part.position[axis] + part.size[axis] / 2);
      }
    }
    camera.target = minimum.map((value, axis) => (value + maximum[axis]) / 2);
    camera.distance = Math.max(8, Math.hypot(...maximum.map((value, axis) => value - minimum[axis])) * 1.8);
  }
  let dragging = false, previousX = 0, previousY = 0, disposed = false;
  const activePointers = new Map();
  let pinchStartDistance = 0, pinchStartZoom = camera.distance;

  const render = () => {
    if (disposed) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    gl.viewport(0, 0, width, height);
    gl.clearColor(0.035, 0.055, 0.095, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 3, gl.FLOAT, false, 0, 0);
    const cp = Math.cos(camera.pitch), sp = Math.sin(camera.pitch);
    const eye = [camera.target[0] + camera.distance * cp * Math.sin(camera.yaw), camera.target[1] + camera.distance * sp, camera.target[2] + camera.distance * cp * Math.cos(camera.yaw)];
    const viewProjection = multiply4(perspective(Math.PI / 4, width / height, 0.1, 10_000), lookAt(eye, camera.target));
    for (const part of parts) {
      gl.uniformMatrix4fv(matrixLocation, false, multiply4(viewProjection, modelMatrix(part)));
      gl.uniform4f(colorLocation, part.color[0], part.color[1], part.color[2], part.alpha);
      gl.drawArrays(gl.TRIANGLES, 0, 36);
    }
  };
  const pointerDistance = () => {
    const points = [...activePointers.values()];
    return points.length < 2 ? 0 : Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
  };
  const onPointerDown = event => {
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    canvas.setPointerCapture?.(event.pointerId);
    if (activePointers.size === 1) {
      dragging = true; previousX = event.clientX; previousY = event.clientY;
    } else if (activePointers.size === 2) {
      dragging = false; pinchStartDistance = pointerDistance(); pinchStartZoom = camera.distance;
    }
  };
  const onPointerMove = event => {
    if (!activePointers.has(event.pointerId)) return;
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (activePointers.size >= 2) {
      const distance = pointerDistance();
      if (pinchStartDistance > 0 && distance > 0) camera.distance = Math.max(3, Math.min(2_000, pinchStartZoom * pinchStartDistance / distance));
      render(); return;
    }
    if (!dragging) return;
    camera.yaw -= (event.clientX - previousX) * 0.008;
    camera.pitch = Math.max(-1.45, Math.min(1.45, camera.pitch + (event.clientY - previousY) * 0.008));
    previousX = event.clientX; previousY = event.clientY; render();
  };
  const onPointerUp = event => {
    activePointers.delete(event.pointerId);
    if (activePointers.size === 1) {
      const remaining = [...activePointers.values()][0];
      previousX = remaining.x; previousY = remaining.y; dragging = true;
    } else dragging = false;
  };
  const onWheel = event => { event.preventDefault(); camera.distance = Math.max(3, Math.min(2_000, camera.distance * Math.exp(event.deltaY * 0.001))); render(); };
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(render);
  resizeObserver?.observe(canvas);
  render();
  return {
    render,
    setParts(nextSnapshot) {
      parts = collectWorldParts(nextSnapshot, options);
      render();
      return parts.length;
    },
    setRenderParts(nextParts) {
      if (!Array.isArray(nextParts)) throw new TypeError("Renderer parts must be an array.");
      parts = nextParts;
      render();
      return parts.length;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      resizeObserver?.disconnect();
      activePointers.clear();
      gl.deleteBuffer(buffer); gl.deleteProgram(program); gl.deleteShader(vertex); gl.deleteShader(fragment);
    },
    camera
  };
}
