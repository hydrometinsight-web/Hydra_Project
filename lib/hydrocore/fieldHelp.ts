// What each input of a block means, in English and Turkish. Shown in the equipment guide; the panel itself stays short and in English.
// Names of fields and buttons stay in English, as on the screen.
import type { Equipment } from './flowsheet'
import { SOLID_FEEDS } from './materials'
import { parsOf } from './unitPars'

/** s: what it is; d: how it works and where to find the figure; ex: with figures. label: the name on the screen when it is not a setting of unitPars. */
export type FieldText = { s: string; d: string; ex?: string }
type Both = { label?: string; en: FieldText; tr: FieldText }

const AGITATED_LEACH: Record<string, Both> = {
  name: {
    label: 'Name',
    en: { s: 'Shown on the drawing, in the stream table and on the PFD.', d: 'Any name you like. For tanks in a row a number helps, such as Leach tank 1 and Leach tank 2.' },
    tr: { s: 'Çizimde, akım tablosunda ve PFD\'de görünen ad.', d: 'İstediğin adı ver. Art arda tanklarda numara işe yarar: Leach tank 1, Leach tank 2.' },
  },
  solids: {
    label: 'Solids',
    en: { s: 'Pulp density when everything has been charged and nothing has dissolved yet.', d: 'Leave it empty and the tank takes what its feeds bring; the grey figure is what that gives. Enter a figure and choose the feed that holds it, usually water: its flow is then worked out, and again after every change. Acid, H2O2 and the moisture of the solids count as liquor. Choose wt %, L/S in m³ of liquor per tonne of solids, or g of solids per litre of liquor. If the other liquids already bring too much, the panel says so.', ex: '1 t/h of solids at 25%: 3 t/h of liquor. With 1 m³/h of acid at SG 1, the water is 2 m³/h.' },
    tr: { s: 'Her şey yüklendiğinde, henüz hiçbir şey çözünmemişken pülp yoğunluğu (başlangıç kuru katı oranı).', d: 'Boş bırakırsan tank, beslemelerinin getirdiğini alır; gri rakam bunun sonucudur. Değer gir ve onu tutacak beslemeyi seç, genelde su: debisi hesaplanır ve her değişiklikten sonra yeniden ayarlanır. Asit, H2O2 ve katının nemi de çözelti sayılır. wt %, L/S (ton katı başına m³ çözelti) veya litre çözelti başına g katı seçebilirsin. Diğer sıvılar zaten fazla getiriyorsa panel bunu söyler.', ex: '1 t/h katı ve %25: 3 t/h çözelti. SG 1 olan 1 m³/h asit varsa su 2 m³/h olur.' },
  },
  acid: {
    label: 'HCl or another acid',
    en: { s: 'Pure acid fed for each tonne of dry solids.', d: 'This is the acid to ore ratio of a leach test. 100% acid counts, not the 37% solution, and acid in recycled liquor counts too. You can also give it as times what is used, or as g/L that must be left free at the end. The line below shows what the metals and the gangue use and what is left. When it is too little, it turns orange.', ex: '100 kg/t and 1 t/h of solids: 100 kg/h of HCl, 0.229 m³/h of HCl 37% (437 g/L).' },
    tr: { s: 'Ton kuru katı başına beslenen saf asit.', d: 'Liç deneyindeki asit/cevher oranıdır. %37\'lik çözelti değil, %100 asit sayılır; geri dönen çözeltideki asit de sayılır. İstersen harcananın katı olarak ya da sonda serbest kalacak g/L olarak ver. Alttaki satır metallerin ve gangın harcadığını, geriye kalanı gösterir. Az gelirse turuncu olur.', ex: '100 kg/t ve 1 t/h katı: 100 kg/h HCl, yani 0,229 m³/h HCl %37 (437 g/L).' },
  },
  ox: {
    label: 'H2O2',
    en: { s: 'Pure H2O2 fed for each tonne of dry solids.', d: '100% H2O2 counts, not the 30% solution. You can also give it as times the need. The need is what copper, silver and other noble metals ask for when they are metal, by charge; acid alone does not dissolve them. H2O2 also breaks down by itself, faster when hot and with copper or iron in solution, so tests decide the excess. It does not change the extraction.', ex: '10 kg/t and 1 t/h of solids: 10 kg/h of H2O2, 0.03 m³/h of H2O2 30% (333 g/L).' },
    tr: { s: 'Ton kuru katı başına beslenen saf H2O2.', d: '%30\'luk çözelti değil, %100 H2O2 sayılır. İstersen ihtiyacın katı olarak ver. İhtiyaç; bakır, gümüş ve diğer soy metallerin metal halindeyken yüke göre istediğidir; yalnız asit bunları çözmez. H2O2 kendiliğinden de bozunur; sıcakta ve çözeltide bakır veya demir varken daha hızlı. Fazlalığı deney belirler. Çözünme verimini değiştirmez.', ex: '10 kg/t ve 1 t/h katı: 10 kg/h H2O2, yani 0,03 m³/h H2O2 %30 (333 g/L).' },
  },
  ion: {
    label: 'Chloride',
    en: { s: 'All chloride in the liquor at the start: acid and salts together.', d: 'Silver and lead stay dissolved only as chloride complexes, so their leach is run at a set chloride. Give g/L or mol/L at the start, or g/L at the end, and choose the salt that brings it: NaCl, CaCl2, AlCl3 or FeCl3. A salt brings chloride without acid. The chloride of the HCl is counted first and the salt adds the rest. The extraction of silver does not change by itself: enter it from a test at this chloride.', ex: '3 mol/L is 106 g/L of Cl.' },
    tr: { s: 'Başlangıçta çözeltideki tüm klorür: asit ve tuzlar birlikte.', d: 'Gümüş ve kurşun yalnızca klorür kompleksi olarak çözeltide kalır; bu yüzden liçleri belirli bir klorürde yürütülür. Başlangıç için g/L veya mol/L, ya da son için g/L ver ve onu getiren tuzu seç: NaCl, CaCl2, AlCl3 veya FeCl3. Tuz, asit getirmeden klorür getirir. Önce HCl\'nin klorürü sayılır, kalanını tuz tamamlar. Gümüşün verimi kendiliğinden değişmez: bu klorürde yapılmış deneyden gir.', ex: '3 mol/L, 106 g/L Cl eder.' },
  },
  rl: {
    en: { s: 'Density of the liquor at the start, t/m³, used only to turn % solids into m³.', d: 'Strong brines and acids are heavier than water, so the same % solids needs fewer m³ of them. Empty means the value of the project. It does not change the mass of the streams or the L/S.', ex: '1 t/h at 25% solids: 3 m³/h of liquor at SG 1, 2.5 m³/h at SG 1.2.' },
    tr: { s: 'Başlangıçtaki çözeltinin yoğunluğu, t/m³; sadece % katıyı m³\'e çevirmek için.', d: 'Derişik tuzlu su ve asit sudan ağırdır; aynı % katı için daha az m³ gerekir. Boş, projenin değeri demektir. Akımların kütlesini ve L/S\'yi değiştirmez.', ex: '%25 katıda 1 t/h: SG 1\'de 3 m³/h, SG 1,2\'de 2,5 m³/h çözelti.' },
  },
  tau: {
    en: { s: 'How long the pulp stays in all tanks together, in hours.', d: 'Take it from the leach curve of your test: the time after which the extraction hardly rises. A continuous tank needs more time than a batch test, because part of the pulp leaves early. With a figure, the results give the volume and diameter. It does not change the extraction.', ex: '3 m³/h of slurry and 4 h: 12 m³ of pulp.' },
    tr: { s: 'Pülpün bütün tanklarda toplam kalma süresi, saat.', d: 'Deneyinin liç eğrisinden al: verimin artık neredeyse artmadığı süre. Sürekli çalışan tank, kesikli deneyden daha uzun süre ister, çünkü pülpün bir kısmı erken çıkar. Değer girersen sonuçlar hacmi ve çapı verir. Çözünme verimini değiştirmez.', ex: '3 m³/h pülp ve 4 h: 12 m³ pülp.' },
  },
  nt: {
    en: { s: 'Number of equal tanks the pulp passes one after the other.', d: 'More tanks in a row let less pulp slip through early. Here it only divides the volume: the balance stays that of one leach.', ex: '12 m³ of pulp in 3 tanks: 4 m³ of pulp each.' },
    tr: { s: 'Pülpün sırayla geçtiği eşit tankların sayısı.', d: 'Art arda daha çok tank, erken kaçan pülpü azaltır. Burada sadece hacmi böler: denge tek bir liçin dengesi olarak kalır.', ex: '3 tankta 12 m³ pülp: her birinde 4 m³ pülp.' },
  },
  fill: {
    en: { s: 'Share of the tank volume that holds pulp.', d: 'The rest is free height for foam, gas and the agitator. Go lower when H2 or CO2 makes the pulp foam.', ex: '4 m³ of pulp at 80%: a tank of 5 m³.' },
    tr: { s: 'Tank hacminin pülp dolu payı.', d: 'Kalanı köpük, gaz ve karıştırıcı için boş yüksekliktir. H2 veya CO2 pülpü köpürtüyorsa düşür.', ex: '%80\'de 4 m³ pülp: 5 m³\'lük tank.' },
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
    label: 'Inputs',
    en: { s: 'The streams that enter this tank.', d: 'A leach tank needs solids, acid and enough water; an oxidant such as H2O2 and recycled liquor or steam can enter too. Give each its own stream, so that you can change one without touching the others. The flow of a liquid feed can be changed here; Details opens the rest of that feed. × only disconnects it, the block stays on the drawing. Click the picture to choose where the highlighted stream enters; that is for the drawing and does not change the balance.' },
    tr: { s: 'Bu tanka giren akımlar.', d: 'Liç tankına katı, asit ve yeterli su gerekir; H2O2 gibi oksitleyici, geri dönen çözelti veya buhar da girebilir. Her birini ayrı akım olarak ver; böylece birini değiştirirken diğerlerine dokunmazsın. Sıvı beslemenin debisini burada değiştirebilirsin; Details o beslemenin gerisini açar. × sadece bağlantıyı keser, blok çizimde kalır. Seçili akımın nereden gireceğini resme tıklayarak belirle; bu sadece çizim içindir, dengeyi değiştirmez.' },
  },
}

const NAME = AGITATED_LEACH.name, TOUT_D: Both = {
  en: { s: 'Temperature of what leaves. Leave it empty to let it follow from what enters.', d: 'With a figure, the results show the heat to add or take away in kW. Heat of reaction and heat loss are not included.' },
  tr: { s: 'Çıkanın sıcaklığı. Boş bırakırsan girenlerin sıcaklığından çıkar.', d: 'Değer girersen sonuçlar verilecek veya alınacak ısıyı kW olarak gösterir. Tepkime ısısı ve ısı kaybı dahil değildir.' },
}
const INPUTS = (en: FieldText, tr: FieldText): Both => ({ label: 'Inputs', en, tr })

const FILTER_PRESS: Record<string, Both> = {
  name: NAME,
  moist: {
    en: { s: 'Weight of liquor in the wet cake, not in the dry solids.', d: 'Weigh a piece of cake wet and after drying: the loss divided by the wet weight. A filter press usually leaves 20 to 40%; fine hydroxides stay wetter. Everything dissolved in this moisture leaves with the cake, so it decides how much metal you lose without a wash.', ex: '1,000 kg/h of dry solids at 30%: 429 kg/h of liquor stays in the cake.' },
    tr: { s: 'Yaş kekteki sıvının ağırlık payı; kuru katıya göre değil, yaş keke göre.', d: 'Bir parça keki yaş ve kurutulmuş tart: kayıp bölü yaş ağırlık. Filtre pres genelde %20 ile 40 bırakır; ince hidroksitler daha yaş kalır. Bu nemde çözünmüş her şey kekle gider; yıkama yoksa ne kadar metal kaybettiğini bu değer belirler.', ex: '1.000 kg/h kuru katı ve %30: kekte 429 kg/h çözelti kalır.' },
  },
  wash: {
    en: { s: 'Share of the liquor in the cake that the wash water replaces.', d: 'It works only when a stream without solids enters the filter itself; without it the figure does nothing. It holds when there is at least as much wash water as liquor in the cake; with less water it falls in proportion. Find it from a test: metal in the moisture of a washed cake against an unwashed one. 70 to 90% is common for a press.', ex: 'Moisture with 10 g/L Cu and 85%: 1.5 g/L is left in the cake.' },
    tr: { s: 'Kekteki çözeltinin, yıkama suyunun yerini aldığı payı.', d: 'Sadece filtrenin kendisine katısız bir akım girerse çalışır; yoksa bu değer bir şey yapmaz. En az kekteki çözelti kadar yıkama suyu varsa geçerlidir; su daha azsa aynı oranda düşer. Deneyden bul: yıkanmış kekin nemindeki metal ile yıkanmamış kekinki. Pres için %70 ile 90 olağandır.', ex: 'Nemde 10 g/L Cu ve %85: kekte 1,5 g/L kalır.' },
  },
  fs: {
    en: { s: 'Share of the solids that passes the cloth into the filtrate.', d: 'Leave it at 0 for a cloth that holds. A new or torn cloth and the first minutes of a cycle let some through. What passes goes on with the liquor, so put a polishing filter after it when that matters.', ex: '1,000 kg/h of solids and 0.5%: 5 kg/h in the filtrate.' },
    tr: { s: 'Bezden geçip süzüntüye karışan katının payı.', d: 'Bez iyi tutuyorsa 0 bırak. Yeni veya yırtık bez ve çevrimin ilk dakikaları biraz geçirir. Geçen katı çözeltiyle devam eder; önemliyse arkasına polish filter koy.', ex: '1.000 kg/h katı ve %0,5: süzüntüde 5 kg/h.' },
  },
  inputs: INPUTS(
    { s: 'The slurry, and the wash water as its own stream.', d: 'The block tells them apart by the solids: with solids it is slurry, without it is wash. So connect the wash water to the filter and not to the tank before it. With two washes, the stronger liquor is used first and the cleaner one last.' },
    { s: 'Pülp ve ayrı bir akım olarak yıkama suyu.', d: 'Blok ikisini katıya göre ayırır: katılıysa pülp, katısızsa yıkama. Bu yüzden yıkama suyunu önceki tanka değil filtreye bağla. İki yıkama varsa önce derişik, sonra temiz olan kullanılır.' }),
}

const CEMENTATION: Record<string, Both> = {
  name: NAME,
  cm: {
    en: { s: 'Which metal powder pushes the others out of solution.', d: 'Enter 100 for the powder and leave the others at 0. The powder must come in as dry solids in its own feed. How much dissolves follows from the charges: 0.083 kg of Al per kg of Ag, 0.28 kg of Al per kg of Cu, 1.03 kg of Zn per kg of Cu. For iron powder name the component Fe2+, because plain Fe is counted as Fe(III). Powder that is not used stays in the cement.', ex: '1 kg/h of silver and 9 kg/h of copper with aluminium: 0.08 + 2.55 = 2.63 kg/h of Al dissolves.' },
    tr: { s: 'Diğer metalleri çözeltiden iten metal tozu.', d: 'Toz için 100 gir, diğerlerini 0 bırak. Toz kendi beslemesinden kuru katı olarak gelmelidir. Ne kadar çözüneceği yüklerden çıkar: kg Ag başına 0,083 kg Al, kg Cu başına 0,28 kg Al, kg Cu başına 1,03 kg Zn. Demir tozu için bileşene Fe2+ adını ver, çünkü sade Fe, Fe(III) sayılır. Kullanılmayan toz sementte kalır.', ex: 'Alüminyumla 1 kg/h gümüş ve 9 kg/h bakır: 0,08 + 2,55 = 2,63 kg/h Al çözünür.' },
  },
  hs: {
    en: { s: 'Share of the free acid that the powder uses up.', d: 'Acid attacks the powder too: that wastes powder and makes hydrogen. In a strongly acid liquor with aluminium or zinc it can be most of the acid, so lower the acid before cementation. The hydrogen is shown under Results; plan the ventilation. 0 leaves this side reaction out and makes the powder look cheaper than it is.' },
    tr: { s: 'Serbest asidin toz tarafından harcanan payı.', d: 'Asit tozu da çözer: toz boşa gider ve hidrojen çıkar. Alüminyum veya çinkoyla kuvvetli asitli çözeltide asidin çoğu böyle harcanabilir; sementasyondan önce asidi düşür. Hidrojen Results altında görünür; havalandırmayı planla. 0, bu yan tepkimeyi dışarıda bırakır ve toz tüketimini olduğundan düşük gösterir.' },
  },
  pr: {
    en: { s: 'How much of each dissolved metal comes out as cement.', d: 'Take it from a test: metal before minus after, divided by before. Give the powder metal itself 0. To take silver before copper, use two tanks: a high figure for Ag and a low one for Cu in the first. Silver that sits in the solids as AgCl is not dissolved and is not counted here.', ex: '1 m³/h with 0.5 g/L Ag and 98%: 0.49 kg/h of silver in the cement.' },
    tr: { s: 'Çözünmüş her metalin ne kadarının sement olarak çöktüğü.', d: 'Deneyden al: önceki eksi sonraki, bölü önceki. Toz metalin kendisine 0 ver. Gümüşü bakırdan önce almak için iki tank kullan: ilkinde Ag için yüksek, Cu için düşük değer. Katıda AgCl olarak duran gümüş çözünmüş değildir, burada sayılmaz.', ex: '0,5 g/L Ag\'li 1 m³/h ve %98: sementte 0,49 kg/h gümüş.' },
  },
  kf: {
    en: { s: 'Dry solids formed for each kg of metal that is deposited.', d: 'Pure metal is 1. Enter more when the cement oxidises or takes salts along. The powder that dissolves is taken off separately.', ex: '10 kg/h deposited and 1.1: 11 kg/h of solids.' },
    tr: { s: 'Çöken her kg metal için oluşan kuru katı.', d: 'Saf metal için 1. Sement oksitleniyor veya tuz taşıyorsa daha yüksek gir. Çözünen toz ayrıca düşülür.', ex: '10 kg/h çöken ve 1,1: 11 kg/h katı.' },
  },
  ac: {
    en: { s: 'Acid the deposition itself uses per kg of metal, or sets free when negative.', d: 'Cementation needs none, so leave it at 0. Acid that attacks the powder belongs in "Free acid used up by the powder".' },
    tr: { s: 'Çökmenin kendisinin kg metal başına harcadığı asit; eksi değer, açığa çıkan asit.', d: 'Sementasyon asit istemez, 0 bırak. Tozu çözen asit "Free acid used up by the powder" alanına girer.' },
  },
  s1: {
    en: { s: 'How thick the cement slurry leaves, % solids by weight.', d: 'It decides how much liquor goes along with the cement. It is not used when only the precipitate outlet is connected: then everything leaves as one slurry, as from a real tank, and the filter after it separates them.' },
    tr: { s: 'Sement pülpünün ne kadar koyu çıktığı, ağırlıkça % katı.', d: 'Sementle ne kadar çözelti gideceğini belirler. Sadece çökelek çıkışı bağlıysa kullanılmaz: o zaman gerçek tanktaki gibi her şey tek pülp olarak çıkar ve ayırmayı arkasındaki filtre yapar.' },
  },
  tout: TOUT_D,
  sg: {
    en: { s: 'Dry density of the cement, t/m³. It sets the volume of the slurry, not the mass balance.', d: 'Empty: worked out from what enters and the project value for what forms. Metal cement is loose and porous, so measure it instead of using the density of the solid metal.' },
    tr: { s: 'Sementin kuru yoğunluğu, t/m³. Kütle dengesini değil, pülpün hacmini belirler.', d: 'Boşsa girenden ve oluşan katı için proje değerinden hesaplanır. Metal sementi gevşek ve gözeneklidir; dolu metalin yoğunluğunu kullanma, ölç.' },
  },
  inputs: INPUTS(
    { s: 'The clear liquor, and the metal powder as its own feed.', d: 'Filter the liquor first: leach residue in it ends up in the cement. For the powder use a reagent or silo feed with dry solids and a grade of about 98%.' },
    { s: 'Berrak çözelti ve ayrı besleme olarak metal tozu.', d: 'Çözeltiyi önce süz: içindeki liç artığı sementte kalır. Toz için kuru katılı ve yaklaşık %98 tenörlü bir reaktif veya silo beslemesi kullan.' }),
}

// Feeds
const LIQUID: Both = {
  label: 'Liquid',
  en: { s: 'Volume of liquid that enters, in m³/h.', d: 'Only the liquid, without the volume of the solids. When you know litres per day, divide by 24,000.', ex: '600 L per day: 0.025 m³/h.' },
  tr: { s: 'Giren sıvının hacmi, m³/h.', d: 'Sadece sıvı; katının hacmi hariç. Günde litre biliyorsan 24.000\'e böl.', ex: 'Günde 600 L: 0,025 m³/h.' },
}
const TEMP: Both = {
  label: 'Temperature',
  en: { s: 'Temperature of this feed; 25 °C when empty.', d: 'It counts for the temperature and the heat of the tanks after it, not for the extraction.' },
  tr: { s: 'Bu beslemenin sıcaklığı; boşsa 25 °C.', d: 'Sonraki tankların sıcaklığını ve ısısını etkiler, çözünme verimini etkilemez.' },
}
const GL: Both = {
  label: 'g/L',
  en: { s: 'What is dissolved in the liquid, per component.', d: 'Grams per litre of liquid. Add a component first with "Add metal, reagent or ion". The × takes it out again.' },
  tr: { s: 'Sıvıda çözünmüş olan, her bileşen için.', d: 'Litre sıvı başına gram. Bileşeni önce "Add metal, reagent or ion" ile ekle. × onu yeniden çıkarır.' },
}
const GRADE: Both = {
  label: '% of solids',
  en: { s: 'What the dry solids hold, per component.', d: 'Per cent of the dry weight, from your analysis. For mg/kg or g/t divide by 10,000. What you do not list, such as glass, silicon or plastic, counts as the rest of the solids.', ex: 'Silver at 500 mg/kg: enter 0.05.' },
  tr: { s: 'Kuru katının içindeki, her bileşen için.', d: 'Analizinden, kuru ağırlığın yüzdesi. mg/kg veya g/t ise 10.000\'e böl. Cam, silisyum veya plastik gibi yazmadıkların katının kalanı sayılır.', ex: '500 mg/kg gümüş: 0,05 gir.' },
}
const EXTRA: Both = {
  label: 'Add a dissolved mass without volume',
  en: { s: 'A component in kg/h that adds no liquid.', d: 'For a salt or gas that dissolves, or when you know only the mass. It is counted as dissolved, not as solids.' },
  tr: { s: 'Sıvı eklemeyen, kg/h olarak bir bileşen.', d: 'Çözünen bir tuz veya gaz için ya da sadece kütleyi biliyorsan. Katı değil, çözünmüş sayılır.' },
}
const GOAL: Both = {
  label: 'Find the flow for me',
  en: { s: 'Works out the acid or alkali flow from the free acid you want.', d: 'Pick the stream to look at and enter the free acid in g/L, then press "Set the flow". The target stays: Checks tells you when a later change moves it. It appears only for an acid or alkali that is connected.' },
  tr: { s: 'İstediğin serbest asitten, asit veya alkali debisini bulur.', d: 'Bakılacak akımı seç, serbest asidi g/L olarak gir, sonra "Set the flow" düğmesine bas. Hedef kalır: sonraki bir değişiklik onu kaydırırsa Checks söyler. Sadece bağlı bir asit veya alkali için görünür.' },
}
const SOLID: Record<string, Both> = {
  name: NAME,
  material: {
    label: 'Material',
    en: { s: 'Fills in a usual composition and SG.', d: 'The figures are round starting values, not an analysis of your material. Pick the nearest one and replace the grades with your own. Metals of an earlier choice are removed.' },
    tr: { s: 'Bilinen bir bileşimi ve SG\'yi doldurur.', d: 'Rakamlar yuvarlak başlangıç değerleridir, senin malzemenin analizi değildir. En yakınını seç ve tenörleri kendi değerlerinle değiştir. Önceki seçimin metalleri silinir.' },
  },
  count: {
    label: 'Used in 24 h',
    en: { s: 'How many bags, drums, trucks or pallets the plant uses in 24 hours of running.', d: 'It sets the dry solids from the weight of one piece and the moisture. Change the dry solids and this figure follows, so fill in only one of them.', ex: '3 bags of 1,000 kg with 10% moisture: 125 kg/h wet, 112.5 kg/h dry.' },
    tr: { s: 'Tesisin 24 saatlik çalışmada kullandığı çuval, varil, kamyon veya palet sayısı.', d: 'Bir parçanın ağırlığı ve nemle kuru katıyı belirler. Kuru katıyı değiştirirsen bu sayı uyar; ikisinden sadece birini doldur.', ex: '%10 nemli 1.000 kg\'lık 3 çuval: 125 kg/h yaş, 112,5 kg/h kuru.' },
  },
  size: {
    label: 'One bag, drum or truck',
    en: { s: 'Weight of one piece as it stands on the scale, moisture included.', d: 'Without the weight of the bag or pallet itself.' },
    tr: { s: 'Bir parçanın kantardaki ağırlığı, nem dahil.', d: 'Çuvalın veya paletin kendi ağırlığı hariç.' },
  },
  moisture: {
    label: 'Moisture',
    en: { s: 'Water in the material, as % of the wet weight.', d: 'It enters the plant as liquid and shows up in the water balance. The box "Liquid" below is this same water, so change only one of the two.', ex: '100 kg/h dry and 10%: 11.1 kg/h of water.' },
    tr: { s: 'Malzemedeki su, yaş ağırlığın yüzdesi.', d: 'Tesise sıvı olarak girer ve su dengesinde görünür. Aşağıdaki "Liquid" kutusu aynı sudur; ikisinden sadece birini değiştir.', ex: '100 kg/h kuru ve %10: 11,1 kg/h su.' },
  },
  liquid: LIQUID,
  solids: {
    label: 'Dry solids',
    en: { s: 'Tonnes per hour of solids without moisture.', d: 'All grades and extractions are worked out on this figure.', ex: '100 kg/h: enter 0.1.' },
    tr: { s: 'Nemsiz katı, saatte ton.', d: 'Bütün tenörler ve verimler bu değer üzerinden hesaplanır.', ex: '100 kg/h: 0,1 gir.' },
  },
  sg: {
    label: 'SG of the dry solids',
    en: { s: 'True density of the dry solids, t/m³. Empty: the value of the project, normally 2.7.', d: 'Not the bulk density of the bag, which is much lower. Measure it with a pycnometer. It gives the volume and the SG of the slurry for pumps, pipes and tanks; the mass balance does not change.', ex: '1 t/h at 2.2: 0.45 m³/h of solids.' },
    tr: { s: 'Kuru katının gerçek yoğunluğu, t/m³. Boşsa projenin değeri, normalde 2,7.', d: 'Çuvalın dökme yoğunluğu değildir; o çok daha düşüktür. Piknometreyle ölç. Pompa, boru ve tank için pülpün hacmini ve SG\'sini verir; kütle dengesi değişmez.', ex: '2,2 yoğunlukta 1 t/h: 0,45 m³/h katı.' },
  },
  temp: TEMP, grade: GRADE, gl: GL,
}
const REAGENT: Record<string, Both> = {
  name: NAME,
  strength: {
    label: 'Usual strengths',
    en: { s: 'Fills in the g/L of a reagent as it is bought.', d: 'HCl 37% is 437 g/L and H2O2 30% is 333 g/L. Give each reagent its own block, so that you can set each flow. Press one, then enter the flow.' },
    tr: { s: 'Satın alındığı haliyle reaktifin g/L değerini doldurur.', d: 'HCl %37, 437 g/L; H2O2 %30, 333 g/L demektir. Her reaktife ayrı blok ver, böylece her birinin debisini ayarlarsın. Birine bas, sonra debiyi gir.' },
  },
  liquid: {
    label: 'Liquid',
    en: { s: 'Flow of the reagent as it is bought, in m³/h.', d: 'Divide the kg/h of pure reagent you need by its g/L. Checks tells you when a leach tank receives too little acid. The balance counts every litre as 1 kg, so the mass of a strong acid is shown too low; the kg/h of HCl itself is right.', ex: '10.6 kg/h of HCl at 437 g/L: 0.0243 m³/h, about 24 L/h.' },
    tr: { s: 'Reaktifin satın alındığı haldeki debisi, m³/h.', d: 'Gereken saf reaktifin kg/h değerini g/L değerine böl. Liç tankına az asit gelirse Checks söyler. Denge her litreyi 1 kg sayar; bu yüzden derişik asit akımının kütlesi düşük görünür, HCl\'nin kendi kg/h değeri doğrudur.', ex: '437 g/L HCl\'den 10,6 kg/h: 0,0243 m³/h, yaklaşık 24 L/h.' },
  },
  solids: {
    label: 'Dry solids',
    en: { s: 'For a reagent that comes as powder, such as metal powder for cementation or lime.', d: 'Enter t/h here, leave the liquid at 0, and give the grade under "% of solids".', ex: '3 kg/h of aluminium powder: 0.003 t/h with 99% Al.' },
    tr: { s: 'Toz gelen reaktif için: sementasyonda metal tozu veya kireç.', d: 'Buraya t/h gir, sıvıyı 0 bırak ve tenörü "% of solids" altında ver.', ex: '3 kg/h alüminyum tozu: 0,003 t/h ve %99 Al.' },
  },
  sg: SOLID.sg, temp: TEMP, gl: GL, grade: GRADE, extra: EXTRA, goal: GOAL,
}
const WATER: Record<string, Both> = {
  name: NAME,
  liquid: {
    label: 'Liquid',
    en: { s: 'Flow of water in m³/h.', d: 'For a leach tank, find it from the % solids you want: water = dry solids × (100 − %) / %. Take off the water that comes with the acid and the moisture. For a filter, one to two times the liquor in the cake is a good start.', ex: '100 kg/h of solids at 10%: 900 kg/h of liquid in all, 0.9 m³/h.' },
    tr: { s: 'Suyun debisi, m³/h.', d: 'Liç tankı için istediğin % katıdan bul: su = kuru katı × (100 − %) / %. Asitle ve nemle gelen suyu düş. Filtre için kekteki çözeltinin bir ile iki katı iyi bir başlangıçtır.', ex: '%10 katıda 100 kg/h katı: toplam 900 kg/h sıvı, 0,9 m³/h.' },
  },
  temp: TEMP, gl: GL,
}
const GENERAL: Record<string, Both> = {
  name: NAME,
  phase: {
    label: 'Aqueous / Organic',
    en: { s: 'Which liquid this feed is.', d: 'Aqueous for all water-based liquor. Organic only for the extractant phase of solvent extraction; the balance keeps the two apart.' },
    tr: { s: 'Bu beslemenin hangi sıvı olduğu.', d: 'Su bazlı bütün çözeltiler için Aqueous. Organic sadece solvent ekstraksiyonun ekstraktan fazı içindir; denge ikisini ayrı tutar.' },
  },
  liquid: LIQUID, solids: SOLID.solids, sg: SOLID.sg, temp: TEMP, gl: GL, grade: GRADE, extra: EXTRA,
}

export const HELP: Record<string, Record<string, Both>> = {
  agitated_leach: AGITATED_LEACH, filter_press: FILTER_PRESS, cementation: CEMENTATION,
  ...Object.fromEntries(SOLID_FEEDS.map((id) => [id, SOLID])), reagent: REAGENT, water: WATER, feed: GENERAL,
}
/** The inputs of a block with their name on the screen and what they mean, in the order of the panel; empty when it has no explanations yet. */
export function fieldHelp(e: Pick<Equipment, 'id' | 'type'>, lang: 'en' | 'tr'): (FieldText & { k: string; label: string })[] {
  const pars = parsOf({ type: e.type, equip: e.id })
  return Object.entries(HELP[e.id] ?? {}).map(([k, t]) => ({ k, label: t.label ?? pars.find((p) => p.k === k)?.label ?? k, ...t[lang] }))
}
