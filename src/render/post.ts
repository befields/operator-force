import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

/** Grade: split-tone, slight saturation, chromatic aberration, vignette, grain (reference GradeShader). */
export const GradeShader = {
  uniforms: { tDiffuse: { value: null }, amount: { value: 0.0005 }, grain: { value: 0.035 }, time: { value: 3.7 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float amount; uniform float grain; uniform float time; varying vec2 vUv;
  float rand(vec2 c){ return fract(sin(dot(c, vec2(12.9898,78.233))) * 43758.5453 + time); }
  void main(){ vec2 d = vUv - 0.5; float r2 = dot(d,d);
    vec3 col; col.r = texture2D(tDiffuse, vUv + d*amount*8.0*r2*4.0).r; col.g = texture2D(tDiffuse, vUv).g; col.b = texture2D(tDiffuse, vUv - d*amount*8.0*r2*4.0).b;
    float l = dot(col, vec3(0.299,0.587,0.114));
    vec3 shadows = vec3(0.86,0.98,1.08); vec3 highs = vec3(1.06,1.0,0.92);
    col *= mix(shadows, highs, smoothstep(0.0, 0.8, l));
    col = mix(vec3(l), col, 1.08);
    col *= 1.0 - smoothstep(0.25, 0.95, r2*2.2)*0.55;
    col += (rand(vUv*900.0)-0.5)*grain;
    gl_FragColor = vec4(col, 1.0); }`,
};

export interface Post {
  composer: EffectComposer;
  bloom: UnrealBloomPass;
  grade: ShaderPass;
  setSize(w: number, h: number, pixelRatio: number): void;
  setView(scene: THREE.Scene, camera: THREE.Camera, bloom: [number, number, number]): void;
  render(time: number): void;
}

/** Post chain from reference finish(): Render -> Bloom -> Output -> Grade -> SMAA. */
export function createPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera,
  bloom: [number, number, number] = [0.42, 0.55, 0.86]): Post {
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), bloom[0], bloom[1], bloom[2]);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  const smaa = new SMAAPass();
  composer.addPass(smaa);
  return {
    composer, bloom: bloomPass, grade,
    setView(sc, cam, b) { renderPass.scene = sc; renderPass.camera = cam; bloomPass.strength = b[0]; bloomPass.radius = b[1]; bloomPass.threshold = b[2]; },
    setSize(w, h, pr) { composer.setPixelRatio(pr); composer.setSize(w, h); },
    render(time) { grade.uniforms.time.value = time % 1000; composer.render(); },
  };
}
