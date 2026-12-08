/**
 * The moving cloud behind the glass (the redesign, 8 Dec 2026), from the plasma.js in Arnav's design. It is the
 * smoke from Nova's orb, drawn as a flat sheet: warped ridged noise, a few layers deep.
 *
 * `startCloud` draws on a canvas until its `stop` is called. It returns null when the browser has no WebGL; the
 * page then keeps its plain glows. With "reduce motion" on, it draws one still picture. Off screen, it rests.
 */

/** How the cloud looks: a tinted cloud on light paper, a faint glow on the dark one. */
export type Look = 'light' | 'dark';

// 3D simplex noise, Ashima Arts (MIT), as used by the orb.
const NOISE = `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const SHADER = `
#define LAYERS 4
precision highp float;
uniform vec2 uRes; uniform float uTime, uInk; uniform vec3 uDeep, uMid, uHot, uInkA, uInkB;
const float SHARP=10.0, SCALE=0.8, DEPTH=1.0, GAIN=0.95, INKMAX=0.32;
${NOISE}
float fbm(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<3;i++){ s+=a*snoise(p); p=p*2.02+vec3(1.7,9.2,3.1); a*=0.5; } return s; }
// x: how close this point is to a tendril, y: how much smoke is here
vec2 wisp(vec3 p, float T){
  vec3 q=p*0.8;
  vec2 w=vec2(snoise(q*0.6+vec3(0.0,0.0,T*0.11)), snoise(q*0.6+vec3(7.3,2.1,-T*0.09)));
  q+=1.1*vec3(w.x,w.y,w.x*w.y);
  float ridge=clamp(1.0-abs(fbm(q+vec3(0.0,T*0.16,T*0.05))),0.0,1.0);
  float mask=smoothstep(-0.35,0.35,snoise(p*0.9+vec3(3.0,-T*0.07,1.0)));
  return vec2(ridge, pow(ridge,SHARP)*mask);
}
vec3 heat(float ridge){ vec3 c=mix(uDeep,uMid,smoothstep(0.7,0.92,ridge)); return mix(c,uHot,smoothstep(0.93,0.995,ridge)); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
vec3 screenColour(vec3 lin){ float l=dot(lin,vec3(0.2126,0.7152,0.0722)); lin=mix(lin,vec3(l),smoothstep(0.3,1.4,l)*0.66); return pow(aces(lin*1.05),vec3(1.0/2.2)); }
void main(){
  vec2 uv=(gl_FragCoord.xy*2.0-uRes)/uRes.y*SCALE;
  float dt=DEPTH/float(LAYERS), z=-0.5*DEPTH, trans=1.0, dens=0.0, strength=mix(0.5,1.0,uInk);
  vec3 col=vec3(0.0);
  for(int i=0;i<LAYERS;i++){
    vec2 k=wisp(vec3(uv,z),uTime);
    float a=k.y*dt*4.2*strength;
    col+=trans*heat(k.x)*a*(0.5+1.1*k.y); dens+=trans*a; trans*=exp(-a*0.5); z+=dt;
  }
  if(uInk>0.5){ // on light paper: a tinted cloud, not a glow
    float k=(1.0-exp(-dens*GAIN))*INKMAX;
    gl_FragColor=vec4(mix(uInkA,uInkB,smoothstep(0.12,0.75,k/INKMAX))*k,k);
  } else {
    col=screenColour(col);
    gl_FragColor=vec4(col,clamp(max(col.r,max(col.g,col.b))*1.2,0.0,1.0));
  }
}`;

const srgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const linear = (hex: string) => srgb(hex).map((v) => v ** 2.2);
const COLOURS: Record<string, number[]> = {
  uDeep: linear('#0b2f8a'),
  uMid: linear('#1f8cff'),
  uHot: linear('#6fd8ff'),
  uInkA: srgb('#7fd4ff'),
  uInkB: srgb('#1d55ff'),
};

/** Drawn at half size and 24 times a second: it is soft and slow, so more would only cost battery. */
const RESOLUTION = 0.5;
const FRAME_MS = 1000 / 24;
/** 20% calmer than the design's 0.55 (Arnav, 9 Dec 2026: "20% less movement"). */
const SPEED = 0.44;

export function startCloud(
  canvas: HTMLCanvasElement,
  look: () => Look,
): { redraw(): void; stop(): void } | null {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl || gl.isContextLost()) return null;
  const program = gl.createProgram();
  const shaders = [
    [gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position=vec4(a,0.0,1.0); }'] as const,
    [gl.FRAGMENT_SHADER, SHADER] as const,
  ].map(([type, source]) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  gl.linkProgram(program);
  shaders.forEach((s) => s && gl.deleteShader(s));
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  // One triangle that covers the whole canvas.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  for (const [name, value] of Object.entries(COLOURS))
    gl.uniform3fv(gl.getUniformLocation(program, name), value);
  const at = {
    res: gl.getUniformLocation(program, 'uRes'),
    time: gl.getUniformLocation(program, 'uTime'),
    ink: gl.getUniformLocation(program, 'uInk'),
  };

  let time = 40;
  const draw = () => {
    const width = Math.max(2, Math.round(canvas.clientWidth * RESOLUTION));
    const height = Math.max(2, Math.round(canvas.clientHeight * RESOLUTION));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    gl.uniform2f(at.res, width, height);
    gl.uniform1f(at.time, time);
    gl.uniform1f(at.ink, look() === 'light' ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // A browser keeps only so many of these alive: a page that is left gives its own back.
  const free = () => gl.getExtension('WEBGL_lose_context')?.loseContext();

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    draw();
    const resized = new ResizeObserver(draw);
    resized.observe(canvas);
    return {
      redraw: draw,
      stop() {
        resized.disconnect();
        free();
      },
    };
  }

  let seen = true;
  const watcher = new IntersectionObserver(([e]) => (seen = e!.isIntersecting));
  watcher.observe(canvas);

  let last = 0;
  let frame = 0;
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (!seen || document.hidden || now - last < FRAME_MS - 2) return;
    time += Math.min((now - last) / 1000, 0.05) * SPEED;
    last = now;
    draw();
  };
  frame = requestAnimationFrame(tick);
  return {
    redraw: draw,
    stop() {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      free();
    },
  };
}
