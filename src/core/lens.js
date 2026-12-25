import { Uniform, Vector3 } from 'three';
import { BlendFunction, Effect } from 'postprocessing';

// What the camera adds: flare from bulbs that are really in shot, and the green
// amplified picture of a camcorder in night mode.
export class LensEffect extends Effect {
  constructor() {
    super('LensEffect', `
      uniform vec3 lampA; uniform float night; uniform float focus; uniform vec3 fly;
      float grain(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 flare(vec2 uv, vec3 l){
        if (l.z < .002) return vec3(0.);
        vec2 k = vec2(aspect, 1.);
        vec2 d = (uv - l.xy) * k;
        float r = length(d);
        float ang = atan(d.y, d.x);
        vec3 c = vec3(1., .66, .34) * .05 / (1. + r * r * 160.);
        c += vec3(.32, .82, 1.) * .22 * exp(-abs(d.y) * 210.) * exp(-abs(d.x) * 4.2);
        c += vec3(1., .8, .55) * .22 * pow(abs(cos(ang * 3. + .35)), 70.) * exp(-r * 13.);
        // Reflections between the glass elements fall on a line through the centre
        vec2 axis = vec2(.5) - l.xy;
        for (int i = 0; i < 4; i++) {
          float f = float(i);
          float at = .55 + f * .43;
          float size = .018 + .021 * mod(f * 1.7, 2.3);
          float q = length((uv - l.xy - axis * at) * k) / size;
          float ring = smoothstep(1., .9, q) * (.35 + .65 * smoothstep(.55, 1., q));
          c += mix(vec3(.9, .5, .2), vec3(.3, .55, .45), f / 3.) * ring * .017;
        }
        return c * l.z;
      }
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){
        vec3 c = inputColor.rgb + flare(uv, lampA);
        // A fly between the bulb and the lens: a soft shadow sweeps the picture
        vec2 away = (uv - .5 - fly.xy) * vec2(aspect, 1.);
        c *= 1. - fly.z * (.16 + .5 * exp(-dot(away, away) * 3.2));
        if (night > .001) {
          float lum = dot(c, vec3(.35, .5, .15));
          // Only the writing is this bright. Everything else drops back.
          float marked = smoothstep(2.4, 3.8, lum);
          float amp = (1. - exp(-lum * 1.7)) * mix(1., mix(.26, 1.25, marked), focus);
          amp += (grain(floor(uv * resolution * .5) + fract(time) * 91.) - .5) * mix(.16, .07, focus);
          amp *= .9 + .1 * sin(uv.y * resolution.y * 1.6);
          vec2 e = (uv - .5) * vec2(1.15, 1.);
          amp *= smoothstep(.78, .3, length(e));
          c = mix(c, vec3(.16, .92, .3) * max(amp, 0.) + vec3(.55, .7, .5) * pow(max(amp, 0.), 5.), night);
        }
        outputColor = vec4(c, inputColor.a);
      }`, {
      blendFunction: BlendFunction.SET,
      uniforms: new Map([
        ['lampA', new Uniform(new Vector3())], ['night', new Uniform(0)],
        ['focus', new Uniform(1)], ['fly', new Uniform(new Vector3())]
      ])
    });
  }
  set(name, x, y, z) { this.uniforms.get(name).value.set(x, y, z); }
  set focus(v) { this.uniforms.get('focus').value = v; }
  set night(v) { this.uniforms.get('night').value = v; }
  get night() { return this.uniforms.get('night').value; }
}
