/* Живой шёлк: фон на WebGL. Без WebGL остаётся градиент из CSS. */
{
  const canvas = document.querySelector('#silk');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };

  const FRAG = `precision mediump float;
    uniform vec2 size, mouse; uniform float time, shift;
    void main() {
      vec2 uv = gl_FragCoord.xy / size;
      float k = size.x / size.y;
      vec2 p = vec2(uv.x * k, uv.y - shift) * 1.25;
      vec2 d = p - vec2(mouse.x * k, mouse.y - shift) * 1.25;
      p += d * exp(-dot(d, d) * 5.) * .45;
      for (float i = 1.; i < 5.; i++) {
        p.x += .42 / i * sin(i * 1.6 * p.y + time + i * 1.3);
        p.y += .34 / i * cos(i * 1.4 * p.x + time * .8 + i * 2.1);
      }
      float a = sin(p.x * 1.9 + p.y * 1.3) * .5 + .5;
      float b = sin(p.y * 2.3 - p.x * 1.1) * .5 + .5;
      vec3 c = vec3(.969, .937, .882);
      c = mix(c, vec3(.875, .757, .616), smoothstep(.3, 1., a) * .82);
      c = mix(c, vec3(.835, .847, .867), smoothstep(.45, 1., b) * .72);
      c += pow(a * (1. - b), 3.) * .16;
      c -= (1. - sin(p.x * 4.6 + p.y * 3.4)) * vec3(.022, .030, .040);
      c += pow(sin(p.x * 3.1 - p.y * 4.2) * .5 + .5, 6.) * .07;
      c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - .5) * .012;
      gl_FragColor = vec4(c, 1.);
    }`;

  if (gl) {
    const prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, 'attribute vec2 v; void main() { gl_Position = vec4(v, 0., 1.); }'));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(gl.getAttribLocation(prog, 'v'));
      gl.vertexAttribPointer(gl.getAttribLocation(prog, 'v'), 2, gl.FLOAT, false, 0, 0);
      const u = name => gl.getUniformLocation(prog, name);
      const at = { size: u('size'), mouse: u('mouse'), time: u('time'), shift: u('shift') };
      const m = { x: .7, y: .6, tx: .7, ty: .6 };

      const draw = now => {
        m.x += (m.tx - m.x) * .06; m.y += (m.ty - m.y) * .06;
        gl.uniform2f(at.size, canvas.width, canvas.height);
        gl.uniform2f(at.mouse, m.x, m.y);
        gl.uniform1f(at.time, now * .00011 + 2);
        gl.uniform1f(at.shift, scrollY * .00022);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      // Фон размытый, поэтому рисуем в трети разрешения и не чаще 30 кадров в секунду
      const fit = () => {
        canvas.width = Math.ceil(innerWidth / 3); canvas.height = Math.ceil(innerHeight / 3);
        gl.viewport(0, 0, canvas.width, canvas.height); draw(0);
      };
      addEventListener('resize', fit); fit();
      canvas.classList.add('ready');
      if (!calm) {
        addEventListener('pointermove', e => { m.tx = e.clientX / innerWidth; m.ty = 1 - e.clientY / innerHeight; }, { passive: true });
        let last = 0;
        const loop = now => { if (now - last > 32) { last = now; draw(now); } requestAnimationFrame(loop); };
        requestAnimationFrame(loop);
      }
    }
  }
}
