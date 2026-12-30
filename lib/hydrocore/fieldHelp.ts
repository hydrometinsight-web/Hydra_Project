// What each input of a unit means, in English and Turkish. Shown in the panel of the unit: s under the field, d and ex behind the "?".
// Names of fields and buttons stay in English, as on the screen.
export type FieldText = { s: string; d: string; ex?: string }
type Both = { en: FieldText; tr: FieldText }

const AGITATED_LEACH: Record<string, Both> = {
  name: {
    en: { s: 'Shown on the drawing, in the stream table and on the PFD.', d: 'Any name you like. For tanks in a row a number helps, such as Leach tank 1 and Leach tank 2.' },
    tr: { s: 'Çizimde, akım tablosunda ve PFD\'de görünen ad.', d: 'İstediğin adı ver. Art arda tanklarda numara işe yarar: Leach tank 1, Leach tank 2.' },
  },
  ext: {
    en: { s: 'How much of each metal in the solids goes into solution.', d: 'Take it from a leach test: metal dissolved divided by metal in the solids that enter. Time, temperature, acid strength and particle size are not calculated; their effect is inside this figure. In a second tank enter the share of what is still left, not of the first feed. Silver can fall back as AgCl in hydrochloric acid, and lead sulfate or chloride dissolves little, so do not keep 90% for them without a test.', ex: 'Solids with 10 kg/h Cu and 92% extraction: 9.2 kg/h in solution, 0.8 kg/h in the residue.' },
    tr: { s: 'Katıdaki her metalin ne kadarının çözeltiye geçtiği.', d: 'Liç deneyinden al: çözünen metal bölü giren katıdaki metal. Süre, sıcaklık, asit derişimi ve tane boyutu hesaplanmaz; etkileri bu yüzdenin içindedir. İkinci tankta ilk beslemenin değil, geriye kalanın yüzdesini gir. Gümüş hidroklorik asitte AgCl olarak çökebilir, kurşun sülfat ve klorür az çözünür; deney olmadan bunlarda %90\'ı bırakma.', ex: '10 kg/h Cu içeren katı ve %92 verim: 9,2 kg/h çözeltiye geçer, 0,8 kg/h artıkta kalır.' },
  },
  hx: {
    en: { s: 'Acid the dissolved metals use, as a share of what their charge asks for.', d: '100% means every positive charge of the metal takes one H+: Cu needs 1.54 kg H2SO4 or 1.15 kg HCl per kg. Use 100% for oxides, hydroxides, and metals that dissolve with acid and an oxidant such as H2O2. Go lower when part of the metal is already a soluble salt, or when another reagent dissolves it. 0% means the metals use no acid at all.', ex: '9.2 kg/h Cu in HCl at 100%: 9.2 × 1.15 = 10.6 kg/h HCl.' },
    tr: { s: 'Çözünen metallerin harcadığı asit; yüklerinin istediğinin yüzdesi olarak.', d: '%100, metalin her artı yükünün bir H+ alması demektir: Cu, kg başına 1,54 kg H2SO4 veya 1,15 kg HCl ister. Oksit, hidroksit ve H2O2 gibi bir oksitleyiciyle asitte çözünen metaller için %100 kullan. Metalin bir kısmı zaten çözünür tuzsa veya başka bir reaktif çözüyorsa düşür. %0, metallerin hiç asit harcamaması demektir.', ex: 'HCl\'de 9,2 kg/h Cu ve %100: 9,2 × 1,15 = 10,6 kg/h HCl.' },
  },
  h2: {
    en: { s: 'Share of the dissolved metal that gives off hydrogen gas.', d: 'Only metal that acid attacks by itself makes H2: Al, Zn, Fe. Oxides do not, and copper and silver do not. The acid use does not change with this figure; it only works out the hydrogen, which you see under Results in Nm³/h. Use it to plan the ventilation, since hydrogen is explosive from about 4% in air.', ex: '1 kg/h of aluminium metal at 100% gives about 1.2 Nm³/h of H2.' },
    tr: { s: 'Çözünen metalin hidrojen gazı çıkaran payı.', d: 'Sadece asidin kendi başına çözdüğü metal H2 çıkarır: Al, Zn, Fe. Oksitler çıkarmaz, bakır ve gümüş de çıkarmaz. Bu değer asit tüketimini değiştirmez; sadece hidrojeni hesaplar ve Results altında Nm³/h olarak gösterir. Havalandırmayı planlarken kullan, çünkü hidrojen havada yaklaşık %4\'ten itibaren patlayıcıdır.', ex: '1 kg/h alüminyum metali ve %100: yaklaşık 1,2 Nm³/h H2.' },
  },
  rx: {
    en: { s: 'Share of a reagent, such as H2O2, that is gone when the slurry leaves.', d: 'It covers both what reacts with the metal and what breaks down by itself. What is left goes on with the liquor to the next unit. It does not raise the extraction: enter that above. It appears only when a reagent is in the list of components.', ex: '10 kg/h H2O2 with 80% used up: 2 kg/h leaves with the slurry.' },
    tr: { s: 'H2O2 gibi bir reaktifin, pülp çıkana kadar tükenen payı.', d: 'Hem metalle tepkimeye gireni hem kendiliğinden bozunanı kapsar. Kalanı çözeltiyle sonraki üniteye gider. Çözünme verimini artırmaz; onu yukarıda sen girersin. Sadece bileşen listesinde bir reaktif varsa görünür.', ex: '10 kg/h H2O2 ve %80 tükenme: 2 kg/h pülple çıkar.' },
  },
  gang: {
    en: { s: 'Acid taken by everything that is not a followed metal, in kg per tonne of dry solids.', d: 'Lime, carbonates, iron and clay in ore; glass, plastic residue and other metals in scrap. Take it from a test: total acid used minus the acid for the metals. 0 means the rest of the solids uses no acid.', ex: '1 t/h of solids and 50 kg/t: 50 kg/h of acid on top of what the metals use.' },
    tr: { s: 'İzlenen metaller dışındaki her şeyin harcadığı asit, ton kuru katı başına kg.', d: 'Cevherde kireç, karbonat, demir ve kil; hurdada cam, plastik kalıntısı ve izlemediğin metaller. Deneyden al: toplam asit tüketimi eksi metallerin asidi. 0, katının kalanı asit harcamıyor demektir.', ex: '1 t/h katı ve 50 kg/t: metallerin harcadığına ek olarak 50 kg/h asit.' },
  },
  gs: {
    en: { s: 'Of the acid used by gangue, how much of its sulfate or chloride stays in the residue.', d: 'With calcium in the solids, sulfuric acid forms gypsum, which stays solid: enter a high figure. Chlorides mostly dissolve, so with HCl leave it at 0. It appears only when an ion such as SO4 or Cl is in the list of components.' },
    tr: { s: 'Gangın harcadığı asitten gelen sülfat veya klorürün artıkta kalan payı.', d: 'Katıda kalsiyum varsa sülfürik asit jips oluşturur ve jips katı kalır: yüksek değer gir. Klorürler çoğunlukla çözünür; HCl ile 0 bırak. Sadece bileşen listesinde SO4 veya Cl gibi bir iyon varsa görünür.' },
  },
  loss: {
    en: { s: 'Share of the remaining solids that dissolves besides the followed metals.', d: 'It makes the residue lighter; the mass is not followed in the liquor. Find it by weighing the dry residue of a test: what is missing after the followed metals are taken off. Glass, silicon and graphite hardly dissolve, so 0 is a good start for them.', ex: '1,000 kg/h of solids, 20 kg/h of metals dissolved and 5% here: 980 × 0.95 = 931 kg/h of residue.' },
    tr: { s: 'İzlenen metaller dışında, kalan katının çözünen payı.', d: 'Artığı hafifletir; bu kütle çözeltide izlenmez. Deneyin kuru artığını tartarak bul: izlenen metaller düşüldükten sonra eksik kalan kısım. Cam, silisyum ve grafit neredeyse çözünmez; onlar için 0 iyi bir başlangıçtır.', ex: '1.000 kg/h katı, 20 kg/h metal çözünüyor ve burada %5: 980 × 0,95 = 931 kg/h artık.' },
  },
  tout: {
    en: { s: 'Temperature of the tank. Leave it empty to let it follow from what enters.', d: 'With a figure, the results show the heat to add or take away in kW, and how much steam of 5 bar that is. Heat of reaction and heat loss through the wall are not included, so a real tank with much acid or metal can run hotter. The temperature does not change the extraction.', ex: 'Slurry enters at 25 °C and you enter 60: Results shows the kW for the heating coil or jacket.' },
    tr: { s: 'Tankın sıcaklığı. Boş bırakırsan girenlerin sıcaklığından çıkar.', d: 'Değer girersen sonuçlar verilecek veya alınacak ısıyı kW olarak ve bunun kaç kg/h 5 bar buhara denk olduğunu gösterir. Tepkime ısısı ve duvardan ısı kaybı dahil değildir; çok asitli veya çok metalli gerçek bir tank daha sıcak olabilir. Sıcaklık, çözünme verimini değiştirmez.', ex: 'Pülp 25 °C\'de giriyor ve 60 girdin: Results, serpantin veya ceket için gereken kW\'ı gösterir.' },
  },
  sg: {
    en: { s: 'Dry density of the residue, t/m³. Leave it empty to keep that of the feed.', d: 'The residue can be lighter or heavier than the feed once the metals are gone. The figure sets the volume and the SG of the slurry, which you need for the pump, the pipe and the size of the tank. It does not change the mass balance. Measure it with a pycnometer.', ex: '900 kg/h of residue at 2.5: 0.36 m³/h of solids in the slurry.' },
    tr: { s: 'Artığın kuru yoğunluğu, t/m³. Boş bırakırsan beslemeninki kalır.', d: 'Metaller gidince artık, beslemeden hafif veya ağır olabilir. Bu değer pülpün hacmini ve SG\'sini belirler; pompa, boru ve tank boyutu için gerekir. Kütle dengesini değiştirmez. Piknometreyle ölç.', ex: '2,5 yoğunlukta 900 kg/h artık: pülpte 0,36 m³/h katı.' },
  },
  inputs: {
    en: { s: 'The streams that enter this tank.', d: 'A leach tank needs solids, acid and enough water; an oxidant such as H2O2 and recycled liquor or steam can enter too. Give each its own stream, so that you can change one without touching the others. The flow of a liquid feed can be changed here; Details opens the rest of that feed. × only disconnects it, the block stays on the drawing. Click the picture to choose where the highlighted stream enters; that is for the drawing and does not change the balance.' },
    tr: { s: 'Bu tanka giren akımlar.', d: 'Liç tankına katı, asit ve yeterli su gerekir; H2O2 gibi oksitleyici, geri dönen çözelti veya buhar da girebilir. Her birini ayrı akım olarak ver; böylece birini değiştirirken diğerlerine dokunmazsın. Sıvı beslemenin debisini burada değiştirebilirsin; Details o beslemenin gerisini açar. × sadece bağlantıyı keser, blok çizimde kalır. Seçili akımın nereden gireceğini resme tıklayarak belirle; bu sadece çizim içindir, dengeyi değiştirmez.' },
  },
}

const HELP: Record<string, Record<string, Both>> = { agitated_leach: AGITATED_LEACH }
/** Explanation of a field, or nothing when that equipment has none yet. */
export const fieldHelp = (equip: string | undefined, k: string, lang: 'en' | 'tr'): FieldText | undefined => HELP[equip ?? '']?.[k]?.[lang]
export const HELPED = HELP
