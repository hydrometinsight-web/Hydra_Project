// Properties of water and steam for the boiler and the turbine: IAPWS-IF97, regions 1, 2 and 4.
// p in bar absolute, T in °C, h in kJ/kg, s in kJ/kg K. Good up to 800 °C, and up to 165 bar at saturation.
const R = 0.461526
const I1 = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 8, 8, 21, 23, 29, 30, 31, 32]
const J1 = [-2, -1, 0, 1, 2, 3, 4, 5, -9, -7, -1, 0, 1, 3, -3, 0, 1, 3, 17, -4, 0, 6, -5, -2, 10, -8, -11, -6, -29, -31, -38, -39, -40, -41]
const N1 = [0.14632971213167, -0.84548187169114, -3.756360367204, 3.3855169168385, -0.95791963387872, 0.15772038513228, -0.016616417199501, 0.00081214629983568, 0.00028319080123804, -0.00060706301565874, -0.018990068218419, -0.032529748770505, -0.021841717175414, -5.283835796993e-05, -0.00047184321073267, -0.00030001780793026, 4.7661393906987e-05, -4.4141845330846e-06, -7.2694996297594e-16, -3.1679644845054e-05, -2.8270797985312e-06, -8.5205128120103e-10, -2.2425281908e-06, -6.5171222895601e-07, -1.4341729937924e-13, -4.0516996860117e-07, -1.2734301741641e-09, -1.7424871230634e-10, -6.8762131295531e-19, 1.4478307828521e-20, 2.6335781662795e-23, -1.1947622640071e-23, 1.8228094581404e-24, -9.3537087292458e-26]
const I2 = [1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4, 5, 6, 6, 6, 7, 7, 7, 8, 8, 9, 10, 10, 10, 16, 16, 18, 20, 20, 20, 21, 22, 23, 24, 24, 24]
const J2 = [0, 1, 2, 3, 6, 1, 2, 4, 7, 36, 0, 1, 3, 6, 35, 1, 2, 3, 7, 3, 16, 35, 0, 11, 25, 8, 36, 13, 4, 10, 14, 29, 50, 57, 20, 35, 48, 21, 53, 39, 26, 40, 58]
const N2 = [-0.0017731742473213, -0.017834862292358, -0.045996013696365, -0.057581259083432, -0.05032527872793, -3.3032641670203e-05, -0.00018948987516315, -0.0039392777243355, -0.043797295650573, -2.6674547914087e-05, 2.0481737692309e-08, 4.3870667284435e-07, -3.227767723857e-05, -0.0015033924542148, -0.040668253562649, -7.8847309559367e-10, 1.2790717852285e-08, 4.8225372718507e-07, 2.2922076337661e-06, -1.6714766451061e-11, -0.0021171472321355, -23.895741934104, -5.905956432427e-18, -1.2621808899101e-06, -0.038946842435739, 1.1256211360459e-11, -8.2311340897998, 1.9809712802088e-08, 1.0406965210174e-19, -1.0234747095929e-13, -1.0018179379511e-09, -8.0882908646985e-11, 0.10693031879409, -0.33662250574171, 8.9185845355421e-25, 3.0629316876232e-13, -4.2002467698208e-06, -5.9056029685639e-26, 3.7826947613457e-06, -1.2768608934681e-15, 7.3087610595061e-29, 5.5414715350778e-17, -9.436970724121e-07]
const J0 = [0, 1, -5, -4, -3, -2, -1, 2, 3]
const N0 = [-9.6927686500217, 10.086655968018, -0.005608791128302, 0.071452738081455, -0.40710498223928, 1.4240819171444, -4.383951131945, -0.28408632460772, 0.021268463753307]
const N4 = [1167.0521452767, -724213.16703206, -17.073846940092, 12020.82470247, -3232555.0322333, 14.91510861353, -4823.2657361591, 405113.40542057, -0.23855557567849, 650.17534844798]

/** Pressure at which water of T boils. */
export function psat(T: number): number {
  const K = T + 273.15, t = K + N4[8] / (K - N4[9]), A = t * t + N4[0] * t + N4[1], B = N4[2] * t * t + N4[3] * t + N4[4], C = N4[5] * t * t + N4[6] * t + N4[7]
  return 10 * ((2 * C) / (-B + Math.sqrt(B * B - 4 * A * C))) ** 4
}
/** Temperature at which water of p boils. */
export function tsat(p: number): number {
  const b = (p / 10) ** 0.25, E = b * b + N4[2] * b + N4[5], F = N4[0] * b * b + N4[3] * b + N4[6], G = N4[1] * b * b + N4[4] * b + N4[7]
  const D = (2 * G) / (-F - Math.sqrt(F * F - 4 * E * G))
  return (N4[9] + D - Math.sqrt((N4[9] + D) ** 2 - 4 * (N4[8] + N4[9] * D))) / 2 - 273.15
}
export type HS = { h: number; s: number }
/** Liquid water. */
export function water(p: number, T: number): HS {
  const K = T + 273.15, t = 1386 / K, q = 7.1 - p / 165.3, u = t - 1.222
  let g = 0, gt = 0
  for (let i = 0; i < N1.length; i++) { const a = N1[i] * q ** I1[i]; g += a * u ** J1[i]; gt += a * J1[i] * u ** (J1[i] - 1) }
  return { h: R * K * t * gt, s: R * (t * gt - g) }
}
/** Steam, at or above saturation. */
export function steam(p: number, T: number): HS {
  const K = T + 273.15, t = 540 / K, q = p / 10, u = t - 0.5
  let g = Math.log(q), gt = 0
  for (let i = 0; i < N0.length; i++) { g += N0[i] * t ** J0[i]; gt += N0[i] * J0[i] * t ** (J0[i] - 1) }
  for (let i = 0; i < N2.length; i++) { const a = N2[i] * q ** I2[i]; g += a * u ** J2[i]; gt += a * J2[i] * u ** (J2[i] - 1) }
  return { h: R * K * t * gt, s: R * (t * gt - g) }
}
/** State at p from its enthalpy or entropy: temperature and dryness. */
function stateAt(p: number, k: 'h' | 's', v: number): { T: number; x: number } {
  const Ts = tsat(p), l = water(p, Ts)[k], g = steam(p, Ts)[k]
  if (v <= g) return { T: Ts, x: Math.max(0, (v - l) / (g - l)) }
  let a = Ts, b = 800
  for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (steam(p, m)[k] < v) a = m; else b = m }
  return { T: (a + b) / 2, x: 1 }
}
const at = (p: number, T: number, x: number): HS => { if (x >= 1) return steam(p, T); const l = water(p, T), g = steam(p, T); return { h: l.h + x * (g.h - l.h), s: l.s + x * (g.s - l.s) } }

/** Work of a turbine in kJ per kg of steam, and the state of the exhaust. eff is the isentropic efficiency, 0 to 1. */
export function expand(p1: number, T1: number, x1: number, p2: number, eff: number): { w: number; T: number; x: number } {
  const Ts = tsat(p1), a = at(p1, x1 < 1 ? Ts : Math.max(T1, Ts), x1)
  if (p2 >= p1) return { w: 0, T: Math.max(T1, Ts), x: x1 }
  const i = stateAt(p2, 's', a.s), w = eff * (a.h - at(p2, i.T, i.x).h), o = stateAt(p2, 'h', a.h - w)
  return { w, T: o.T, x: o.x }
}
