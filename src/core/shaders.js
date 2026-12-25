import { ShaderChunk } from 'three';
import { LITE } from '../config.js';

// Two of three.js's own tricks show up as dots and weave on paper this close.
// Both are replaced here, before any material is built.
function swap(chunk, find, put) {
  const next = ShaderChunk[chunk].replace(find, put);
  if (next === ShaderChunk[chunk]) console.warn(`three.js changed ${chunk}; update core/shaders.js`);
  ShaderChunk[chunk] = next;
}

// Shadow edges: three scatters its samples at random for every pixel, which
// reads as dithering. A fixed tent filter gives a smooth edge instead.
const tap = (x, y) => `texture( shadowMap, vec3( base + vec2( ${x}, ${y} ) * texelSize, shadowCoord.z ) )`;
const small = `
  vec2 wa = 3.0 - 2.0 * st; vec2 wb = 1.0 + 2.0 * st;
  vec2 a = ( 2.0 - st ) / wa - 1.0; vec2 b = st / wb + 1.0;
  shadow = ( wa.x * wa.y * ${tap('a.x', 'a.y')} + wb.x * wa.y * ${tap('b.x', 'a.y')}
    + wa.x * wb.y * ${tap('a.x', 'b.y')} + wb.x * wb.y * ${tap('b.x', 'b.y')} ) / 16.0;`;
const row = (y, w) => `${w} * ( wa.x * ${tap('a.x', y)} + 7.0 * ${tap('m.x', y)} + wb.x * ${tap('b.x', y)} )`;
const large = `
  vec2 wa = 4.0 - 3.0 * st; vec2 wb = 1.0 + 3.0 * st;
  vec2 a = ( 3.0 - 2.0 * st ) / wa - 2.0; vec2 m = ( 3.0 + st ) / 7.0; vec2 b = st / wb + 2.0;
  shadow = ( ${row('a.y', 'wa.y')} + ${row('m.y', '7.0')} + ${row('b.y', 'wb.y')} ) / 144.0;`;
swap('shadowmap_pars_fragment', /vec2 radius = shadowRadius \* texelSize;[\s\S]*?\) \* 0\.2;/, `
  vec2 at = shadowCoord.xy * shadowMapSize;
  vec2 base = floor( at + 0.5 );
  vec2 st = at + 0.5 - base;
  base = ( base - 0.5 ) * texelSize;
  ${LITE ? small : large}`);
swap('shadowmap_pars_fragment', /interleavedGradientNoise\( gl_FragCoord\.xy \)/g, '0.35');

// Relief: three compares neighbouring pixels, so once the texture is magnified
// its texels show as a woven grid. Reading the slope across whole texels keeps
// it continuous, at the same strength.
swap('bumpmap_pars_fragment', /float Hll[\s\S]*?return vec2\( dBx, dBy \);/, `
  vec2 size = vec2( textureSize( bumpMap, 0 ) );
  vec2 wide = max( abs( dSTdx ), abs( dSTdy ) );
  vec2 reach = max( 1.25 / size, wide * 0.75 );
  vec2 slope = vec2(
    texture2D( bumpMap, vBumpMapUv + vec2( reach.x, 0.0 ) ).x - texture2D( bumpMap, vBumpMapUv - vec2( reach.x, 0.0 ) ).x,
    texture2D( bumpMap, vBumpMapUv + vec2( 0.0, reach.y ) ).x - texture2D( bumpMap, vBumpMapUv - vec2( 0.0, reach.y ) ).x
  ) / ( 2.0 * reach );
  return bumpScale * vec2( dot( slope, dSTdx ), dot( slope, dSTdy ) );`);
