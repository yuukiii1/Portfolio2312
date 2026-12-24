import { Matrix4, Uniform } from 'three';
import { BlendFunction, Effect, EffectAttribute } from 'postprocessing';

const SHUTTER = 1 / 100; // how long the film is exposed, whatever the frame rate

// Blur from camera movement. Depth tells each pixel where it was last frame, so
// near things smear more than far ones and a still camera stays sharp.
export class MotionBlurEffect extends Effect {
  constructor(camera, samples) {
    super('MotionBlurEffect', `
      uniform mat4 unproject; uniform mat4 before; uniform float exposure;
      void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor){
        vec4 world = unproject * vec4(vec3(uv, depth) * 2. - 1., 1.);
        vec4 was = before * vec4(world.xyz / world.w, 1.);
        vec2 move = (uv - (was.xy / was.w * .5 + .5)) * exposure;
        float len = length(move);
        if (len < .0006 || was.w <= 0.) { outputColor = inputColor; return; }
        move *= min(1., .055 / len);
        float jitter = fract(sin(dot(uv * resolution, vec2(12.9898, 78.233))) * 43758.5453) - .5;
        vec3 sum = vec3(0.);
        for (int i = 0; i < ${samples}; i++) {
          float t = (float(i) + .5 + jitter) / ${samples}. - .5;
          sum += textureLod(inputBuffer, clamp(uv + move * t, 0., 1.), 0.).rgb;
        }
        outputColor = vec4(sum / ${samples}., inputColor.a);
      }`, {
      blendFunction: BlendFunction.SET,
      attributes: EffectAttribute.CONVOLUTION | EffectAttribute.DEPTH,
      uniforms: new Map([['unproject', new Uniform(new Matrix4())], ['before', new Uniform(new Matrix4())], ['exposure', new Uniform(0)]])
    });
    this.view = camera;
    this.now = new Matrix4();
    this.last = null;
  }
  update(_, __, dt) {
    const { view, now } = this;
    view.updateMatrixWorld();
    now.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse);
    if (!this.last) this.last = now.clone();
    this.uniforms.get('unproject').value.copy(now).invert();
    this.uniforms.get('before').value.copy(this.last);
    this.uniforms.get('exposure').value = Math.min(3, SHUTTER / Math.max(dt, 1e-3));
    this.last.copy(now);
  }
}
