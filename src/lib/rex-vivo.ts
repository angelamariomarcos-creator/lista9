/**
 * Dibuja el vídeo de Rex sin fondo. El archivo lleva la imagen arriba y la silueta debajo,
 * porque el iPhone y Android no se ponen de acuerdo en un vídeo transparente.
 */
export function pintorDeRex(lienzo: HTMLCanvasElement): ((video: HTMLVideoElement) => void) | null {
  const gl = lienzo.getContext("webgl", { alpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;

  const programa = gl.createProgram();
  const piezas: [number, string][] = [
    [gl.VERTEX_SHADER, "attribute vec2 p; varying vec2 v; void main() { v = vec2(p.x + 1.0, 1.0 - p.y) / 2.0; gl_Position = vec4(p, 0.0, 1.0); }"],
    [
      gl.FRAGMENT_SHADER,
      `precision mediump float; varying vec2 v; uniform sampler2D t;
      void main() {
        float a = smoothstep(0.04, 0.96, texture2D(t, vec2(v.x, clamp(v.y, 0.002, 0.998) / 2.0 + 0.5)).g);
        gl_FragColor = vec4(texture2D(t, vec2(v.x, clamp(v.y, 0.002, 0.998) / 2.0)).rgb * a, a);
      }`,
    ],
  ];
  for (const [tipo, codigo] of piezas) {
    const pieza = gl.createShader(tipo)!;
    gl.shaderSource(pieza, codigo);
    gl.compileShader(pieza);
    gl.attachShader(programa, pieza);
  }
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) return null;
  gl.useProgram(programa);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const punto = gl.getAttribLocation(programa, "p");
  gl.enableVertexAttribArray(punto);
  gl.vertexAttribPointer(punto, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const eje of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, eje, gl.CLAMP_TO_EDGE);
  for (const filtro of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filtro, gl.LINEAR);

  return (video) => {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}
