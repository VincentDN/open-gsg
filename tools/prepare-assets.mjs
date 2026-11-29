import {createHash} from 'node:crypto';
import {mkdir, writeFile} from 'node:fs/promises';

const source = 'https://raw.githubusercontent.com/VincentDN/vincentdenil-site/5ae22527235b2da65b2c238e06e5f8a05b3fd3ef/projects/ww2044-total-war/';
const assets = [
  ["barracks/data/tex0.webp","barracks/data/tex0.webp","95b644ac809a738c763b27822a0b6354a860af0a"],
  ["barracks/data/tex1.webp","barracks/data/tex1.webp","b7aafab679253c7321e63906c750b18f3d704289"],
  ["barracks/data/tex10.webp","barracks/data/tex10.webp","edd19818b8a865b3230433e51ae7bbe26181486c"],
  ["barracks/data/tex2.png","barracks/data/tex2.png","0bdefc38a5bee9df21acc8db0f42168ae0b1b166"],
  ["barracks/data/tex3.webp","barracks/data/tex3.webp","39724902a4dd9854cd5e3f87964e77fb5e90f905"],
  ["barracks/data/tex4.webp","barracks/data/tex4.webp","bc83213769a11eeb104ca2965f6e29304d6abcd8"],
  ["barracks/data/tex5.webp","barracks/data/tex5.webp","143ddb0dc35bddeb9c0ca3b408ac534778e5394d"],
  ["barracks/data/tex6.webp","barracks/data/tex6.webp","c9b753c117c3f14e831fa92e3a41c81f0bf57005"],
  ["barracks/data/tex7.webp","barracks/data/tex7.webp","3cc66b8226bd4d25decdfb869625cd5fb8834720"],
  ["barracks/data/tex8.webp","barracks/data/tex8.webp","c24d3bfd6c41a6d740c0304bfb259049c9edb003"],
  ["barracks/data/tex9.webp","barracks/data/tex9.webp","e4ff2eb7773b0254c797c61d5f361f3e9620d374"],
  ["battle/sfx/a_bird-1.mp3","battle/sfx/a_bird-1.mp3","c18db7854d5e78b2f0619c6490faac1fadcfda6c"],
  ["battle/sfx/a_crow-1.mp3","battle/sfx/a_crow-1.mp3","d7476a7d859a606032846efa3abfd4a65d895877"],
  ["battle/sfx/a_gust-1.mp3","battle/sfx/a_gust-1.mp3","23efdaa8b76ba648911332da4e00ca7f1506a0b7"],
  ["battle/sfx/amb_bed.mp3","battle/sfx/amb_bed.mp3","0207bb802617db1de0091785d1d6eec1a1fc81b6"],
  ["battle/sfx/g_battle_near-1.mp3","battle/sfx/g_battle_near-1.mp3","54d8f5ff0bb74f3d34368b184b09d0c9c96ed603"],
  ["battle/sfx/g_dmr_near-1.mp3","battle/sfx/g_dmr_near-1.mp3","1338afb7e933fb8677cd8771dfd0a4e539b88e80"],
  ["battle/sfx/g_far_rifle-1.mp3","battle/sfx/g_far_rifle-1.mp3","105d6119663b5f1bf3fe5dcb7cda4cdf4f5a7cca"],
  ["battle/sfx/g_far_rifle-2.mp3","battle/sfx/g_far_rifle-2.mp3","16c7830c1c69d4d1b99e06bb8f97bee9012db14a"],
  ["battle/sfx/g_far_smg-1.mp3","battle/sfx/g_far_smg-1.mp3","eff5c2af086f9ad7df26463c5d877c47ca1b9bb4"],
  ["battle/sfx/g_far_smg-2.mp3","battle/sfx/g_far_smg-2.mp3","0da523b954bfd1582eabd9c150a1b3b99473dca4"],
  ["battle/sfx/g_rifle_near-1.mp3","battle/sfx/g_rifle_near-1.mp3","45145cd5a2395eb666503a133c0d3591e7f15da2"],
  ["battle/sfx/g_rifle_near-2.mp3","battle/sfx/g_rifle_near-2.mp3","b3e04cf9c071f16300c85f11bf709176a8694909"],
  ["battle/sfx/g_smg_near-1.mp3","battle/sfx/g_smg_near-1.mp3","d423358dc877164409e6593d8f3751ae8aa13cb1"],
  ["battle/sfx/g_smg_near-2.mp3","battle/sfx/g_smg_near-2.mp3","1cd78240d1d4cc8b9f1a96320d6836988e8b812e"],
  ["battle/sfx/i_ric-1.mp3","battle/sfx/i_ric-1.mp3","3138ccb2b83864960c3ffbe7ece65db89e551ab5"],
  ["battle/sfx/i_ric-2.mp3","battle/sfx/i_ric-2.mp3","e3f53f769b47e053fcf899765ef8ecd3e90ce2f2"],
  ["battle/sfx/i_whiz-1.mp3","battle/sfx/i_whiz-1.mp3","eb91269cca7a7d9002c5728dd5d7ca31e76b8d95"],
  ["battle/sfx/i_whiz-2.mp3","battle/sfx/i_whiz-2.mp3","a060561ca212cee075faddda8ced653c8cd75615"],
  ["battle/sfx/x_debris-1.mp3","battle/sfx/x_debris-1.mp3","14bfe945b4341452ea06d0a43a2bff9a3a7407fd"],
  ["battle/sfx/x_far-1.mp3","battle/sfx/x_far-1.mp3","0c35ee4dc2b45c0f630ae2c4d1bd1efc1140528b"],
  ["battle/sfx/x_far-2.mp3","battle/sfx/x_far-2.mp3","315f3697dacfdbb20f67a73711aeb1aefb21ffec"],
  ["battle/sfx/x_near-1.mp3","battle/sfx/x_near-1.mp3","b18276cb40eb5d00ae344756d143fcd644da489b"],
  ["battle/sfx/x_near-2.mp3","battle/sfx/x_near-2.mp3","423db22d1711c31f8b48b91b05ffd0607c9f9081"],
  ["battle/tex/brick/map.webp","battle/tex/brick/map.webp","4a3f7a02e9d06f56401cd38ae16fa6023145599f"],
  ["battle/tex/brick/normal.webp","battle/tex/brick/normal.webp","b0befecdac0355a52a2af05795ba13f9f8a855a5"],
  ["battle/tex/burlap/map.webp","battle/tex/burlap/map.webp","be4a7a645bc8f60f475b6fa280a9cf6fd1dfd3b2"],
  ["battle/tex/burlap/normal.webp","battle/tex/burlap/normal.webp","f4932a48eaa7af5a0b49474675493f0c816412c2"],
  ["battle/tex/cobble/map.webp","battle/tex/cobble/map.webp","e4fd6643e4570a63f3401b3ee04f68b2109d569d"],
  ["battle/tex/cobble/normal.webp","battle/tex/cobble/normal.webp","0bba7ba8810dd7d189047168d53b68517ddc7c59"],
  ["battle/tex/dirt/map.webp","battle/tex/dirt/map.webp","247e13e734d695a46c1bc4b736314e06a07d55fd"],
  ["battle/tex/dirt/normal.webp","battle/tex/dirt/normal.webp","aff0c8373dd19aa7f40cbe7af5625afaf4642cc3"],
  ["battle/tex/lawn/map.webp","battle/tex/lawn/map.webp","85dcdc6de78bd25b887cc0a24d1053f101fad4d0"],
  ["battle/tex/lawn/normal.webp","battle/tex/lawn/normal.webp","6e61d8c34658209200dc1b442e9bb81e72471972"],
  ["battle/tex/plaster/map.webp","battle/tex/plaster/map.webp","2939a6b7310f0146bcc86b9f920963dac2211f79"],
  ["battle/tex/plaster/normal.webp","battle/tex/plaster/normal.webp","e596ed0901958324bfa4609937c898e5e852e878"],
  ["battle/tex/rooftiles/map.webp","battle/tex/rooftiles/map.webp","6c333f78b6f45783ec1fcb2d23e6432af0a9f252"],
  ["battle/tex/rooftiles/normal.webp","battle/tex/rooftiles/normal.webp","009b0b351ec0cd41975c80b6a30c57de75576b1d"],
  ["battle/tex/sky.webp","battle/tex/sky.webp","f985a93eb740ac69addc2bdee77b87d720d36989"],
  ["battle/tex/timber/map.webp","battle/tex/timber/map.webp","7a9f61e01e5045feb5976488e1a36ce3fa328455"],
  ["battle/tex/timber/normal.webp","battle/tex/timber/normal.webp","de6de20c1354ff67b2cbc603c05a35160c85df64"],
  ["strategic-map/audio/amb-countryside.mp3","audio/amb-countryside.mp3","16d6e04b1aa1513ed1837b9311a7b054326df5a3"],
  ["strategic-map/audio/march-gravel.mp3","audio/march-gravel.mp3","474ece65bf139249ab3a1443c0d4b66aaa2cb390"],
  ["strategic-map/audio/radio-chatter-1.mp3","audio/radio-chatter-1.mp3","338d27621b22481a24371acb9ad9dccadc626c67"],
  ["strategic-map/audio/radio-chatter-2.mp3","audio/radio-chatter-2.mp3","38c8ce8d327755bc4dfcb61fad876e7ad9e7d05b"],
  ["strategic-map/audio/radio-chatter-3.mp3","audio/radio-chatter-3.mp3","5912a6e1a19c0ed3052133e4235c8cb13c53659f"],
  ["strategic-map/audio/radio-chatter-4.mp3","audio/radio-chatter-4.mp3","6d015ea8bc3b13b1d382e37cf18f91cb3e4497bb"],
  ["strategic-map/audio/voices.mp3","audio/voices.mp3","2e7112f1ce0bb0132dd546168c6184c27482bb1d"],
  ["barracks/data/soldiers.bin","barracks/data/soldiers.bin","8cda1636429b463fa629d7882cd5934feae6fdff"],
].map(([path, file, sha]) => ({url: source + path, file, sha}));
assets.push({url: 'https://raw.githubusercontent.com/VincentDN/escape-from-claudov/cec573d853da08a10197d061c68106aad07f2bb4/assets/music/bed-machines.ogg', file: 'audio/field-radio.ogg', sha: 'f41b46dd9b94d2d756667532fd6f483ab5a3fb87'});

async function prepare({url, file, sha}) {
  const response = await fetch(url, {signal: AbortSignal.timeout(30_000)});
  if (!response.ok) throw new Error(`Download failed for ${file} (HTTP ${response.status}).`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const hash = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
  if (hash !== sha) throw new Error(`Unexpected source revision for ${file}.`);

  // The original soldier bundle put the Partisan rifle between the first two bodies.
  // Remove its geometry and preserve body offsets for the quantized mesh loader.
  if (file === 'barracks/data/soldiers.bin') bytes.fill(0, 578828, 725564);
  const destination = new URL('../web/' + file, import.meta.url);
  await mkdir(new URL('.', destination), {recursive: true});
  await writeFile(destination, bytes);
}

for (let i = 0; i < assets.length; i += 8) {
  await Promise.all(assets.slice(i, i + 8).map(prepare));
}
console.log(`Prepared ${assets.length} verified OpenGSG assets.`);
