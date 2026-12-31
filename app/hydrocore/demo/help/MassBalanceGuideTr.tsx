'use client'

import { B, Dl, Eq, Guide, H, Ol, Sec, Ul } from './GuideParts'
import EquipmentGuide from './EquipmentGuide'
import { acidPerKg } from '@/lib/hydrocore/unitPars'
import { DENS } from '@/lib/hydrocore/balance'

// Turkish version of MassBalanceGuide: same sections and ids. Buttons and settings keep their English name, as on the screen.
const c = (v: number | string) => String(v).replace('.', ',')
const f = (m: string) => c(acidPerKg(m, 'H2SO4').toFixed(2))
const TOC = [['start', 'Hızlı başlangıç'], ['equipment', 'Ekipman ve örnekler'], ['feeds', 'Beslemeler'], ['settings', 'Ünite ayarları'], ['reactions', 'Tepkimeler ve asit'], ['sx', 'Solvent ekstraksiyon'], ['dosing', 'Asit ve alkali dozu'], ['sheets', 'Büyük tesiste sayfalar'], ['ions', 'İyonlar: sülfat, klorür'], ['loops', 'Geri dönüşler ve döngüler'], ['heat', 'Sıcaklık ve ısı'], ['energy', 'Buhar, elektrik ve asit'], ['results', 'Sonuçlar'], ['reports', 'Raporlar'], ['old', 'Eski akım şemaları'], ['messages', 'Mesajlar'], ['keys', 'Kısayollar'], ['limits', 'Sınırlar']]

export default function MassBalanceGuideTr() {
  return (
    <Guide toc={TOC}>
      <Sec id="start" title="Hızlı başlangıç">
        <p>Araç; sıvı, katı, gaz ve her bileşeni akım şeması boyunca, kararlı durumda izler. Sen yazdıkça yeniden hesaplar.</p>
        <Ol items={[
          <>Hazır bir akım şemasıyla ya da boş sayfayla başla.</>,
          <>Soldaki listeden ekipmana tıkla, çizime yerleşir. Bağlamak için çıkış noktasından sonraki üniteye sürükle.</>,
          <>Bir <B>beslemeye</B> sağ tıkla, debisini gir ve getirdiği metal, reaktif ve iyonları ekle. Denge her birini oradan itibaren izler.</>,
          <>Her <B>üniteye</B> sağ tıkla ve bildiklerini gir: çözünme verimi, % katı, kek nemi. Turuncu değerler, henüz kimsenin onaylamadığı başlangıç değerleridir.</>,
          <>Girdi paneli sağda bir sütundur. Başlığından sürüklersen yüzer; sağ kenara bırakırsan yeniden sütun olur.</>,
          <>Alttaki akım tablosunu oku. Üst çubuk dengenin kapanıp kapanmadığını söyler.</>,
        ]} />
      </Sec>

      <Sec id="equipment" title="Ekipman ve örnekler">
        <p>Bir ekipmanı ara; ne yaptığını, nasıl bağlandığını ve çalışmaya hazır küçük bir örneğini gör. Akım şemasında, listedeki her satırın yanındaki <B>?</B> aynı sayfayı ayrı sekmede açar.</p>
        <EquipmentGuide compact />
      </Sec>

      <Sec id="feeds" title="Beslemeler">
        <p>Metal, reaktif ve iyonları, onları getiren beslemede <B>Add metal, reagent or ion</B> ile eklersin. Bir beslemede eklenen, diğerlerinde de önerilir. × onu beslemeden çıkarır; başka besleme veya tankta yoksa akım şemasından da çıkar.</p>
        <Dl rows={[
          ['Reaktif', '"Reagent addition" bloğunda H2SO4 %98 veya HCl %37 gibi bilinen derişimlerin düğmeleri vardır. Sana sadece debiyi girmek kalır.'],
          ['Sıvı', 'Hacimsel debi ve her bileşenin g/L değeri. Solvent ekstraksiyonun organik fazı için Organic seç: denge onu sulu fazdan ayrı tutar.'],
          ['Kuru katı', 'Saatte ton kuru katı ve her bileşenin katı içindeki %\'si. Pülpte hem sıvı debisi hem katı vardır.'],
          ['Katının SG\'si', '"SG of the dry solids" alanına kuru katının yoğunluğunu t/m³ olarak gir. Boş bırakırsan projenin değeri kullanılır. Pülp hacmi ve pülp SG\'si buradan çıkar.'],
          ['Gaz veya buhar', '"Gas / steam feed" bloğunu kullan: kg/h olarak kuru gaz ve buhar, bir de taşıdığı bileşenler.'],
          ['Çözünmüş kütle', 'Hacimsiz, kg/h olarak eklenen bileşen. Sadece çözünmüş miktarı biliyorsan işe yarar.'],
          ['Sıcaklık', 'Sen girene kadar 25 °C.'],
        ]} />
        <p>Silinen bir beslemeden kalan metaller, ünite panelinin üstünde <B>Not in any feed</B> kutusunda görünür. Oradan × ile silebilirsin.</p>
      </Sec>

      <Sec id="settings" title="Ünite ayarları">
        <p>Her ünite, işinin bağlı olduğu rakamları sorar. Boş kutu, gri görünen başlangıç değerini kullanır.</p>
        <Dl rows={[
          ['Liç', 'Her metalin katıdan çözünme verimi, gangın harcadığı asit ve çözünen diğer katılar. Yığın veya havuzda, liç edilmiş cevher orada kalır ve orada sayılır.'],
          ['Tikiner, durultucu', 'Alt akımın % katısı. Çözeltinin gerisi üstten taşar.'],
          ['CCD', 'Tikiner sayısı ve karışma verimi. Katısız akım yıkama suyudur ve katıya ters yönde gider.'],
          ['Filtre, santrifüj', 'Kekin nemi ve yıkamanın yerini aldığı ana çözelti payı. Katısız akım yıkama suyudur. İki yıkama varsa önce derişik, sonra temiz olan kullanılır.'],
          ['Sementasyon', 'Neyin çöktüğü ve işi hangi metal tozunun yaptığı. Toz katı olarak girer ve yüküne göre çözünür; serbest asit daha fazlasını harcayıp hidrojen çıkarabilir. Art arda tanklarda her şeyi tek pülp olarak geçirmek için sadece çökelek çıkışını bağla.'],
          ['Solvent ekstraksiyon', 'Bloktaki kademe sayısı ve bir kademede geçen her metalin payı. Panelin üstünde O/A, organikteki metal, kalan asit ve toplam pay görünür.'],
          ['Çöktürme', 'Çöken her metalin payı ve kg metal başına oluşan kg kuru katı; örneğin Ni(OH)2 için 1,58.'],
          ['Kristalizatör', 'Kristalleşen pay ve kg metal başına kg kristal: NiSO4·6H2O 4,48, CuSO4·5H2O 3,93, Li2CO3 5,32.'],
          ['Elektrokazanım', 'Tek geçişte kaplanan her metalin payı ve ton başına kWh.'],
          ['Zenginleştirme', 'Kütle çekimi ve her metalin kazanımı.'],
          ['Evaporatör', 'Suyun buharlaşan payı.'],
          ['Membranlar', 'Süzüntüye geçen su ve her bileşenin tutulma oranı.'],
        ]} />
        <p><B>Accept them</B>, bir ünitenin başlangıç değerlerini senin değerlerin olarak onaylar. Ekstraksiyon, sıyırma, CCD, liç ve elektrokazanımda <B>Take over a saved calculation</B>, ayarları diğer HydroCore araçlarından doldurur.</p>
      </Sec>

      <Sec id="reactions" title="Tepkimeler ve asit">
        <p>Bileşenlerden biri asitse araç, ne kadar harcandığını ve oluştuğunu her metalin yükünden hesaplar.</p>
        <p>Liçte ayrıca Al veya Zn gibi bir metalin <B>hidrojen çıkararak çözünen</B> payını ve H2O2 gibi bir reaktifin <B>tükenen</B> payını verebilirsin. Hidrojen, ünitenin sonuçlarında Nm³/h olarak görünür. Akımlardan biri değildir; havalandırmasını ayrıca planla.</p>
        <Eq>Cu {f('Cu')} · Ni {f('Ni')} · Co {f('Co')} · Zn {f('Zn')} · Fe(III) {f('Fe')} · Al {f('Al')} kg H2SO4 / kg metal</Eq>
        <Ul items={[
          <><B>Liç</B> asit harcar, buna gangın aldığı eklenir.</>,
          <>Katyon değiştirici ile <B>ekstraksiyon</B> asidi rafinata geri verir, <B>sıyırma</B> harcar. Solvatlayan ekstraktanda <B>Acid exchange</B> değerini %0 yap.</>,
          <><B>Elektrokazanım</B> anotta asit oluşturur.</>,
          <>Başka bir değerlik için onu bileşen adına yaz, örneğin Fe2+. Oksit gibi element olmayan bileşen asit harcamaz.</>,
          <>Sülfürde veya oksitleyicili liçte <B>Acid exchange</B> değerini kendi kimyana göre değiştir.</>,
        ]} />
      </Sec>

      <Sec id="sx" title="Solvent ekstraksiyon devreleri">
        <Ul items={[
          <>Ekipman listesinde Solvent extraction altındaki <B>Add a whole SX circuit</B>; ekstraksiyon, scrub, sıyırma ve organik tankını bağlı olarak yerleştirir. Yeni bir beslemeden ya da var olan bir akımdan başlayabilir.</>,
          'Bir blok birkaç karşı akımlı kademe içerebilir. Her biri %60 alan 3 kademe birlikte 1 − 0,4³ = %93,6 alır. Kademelerin arasına akım giriyorsa ayrı bloklar kullan.',
          'Asidik ekstraktan, yüklediği her metal için asit verir. Rafinat fazla asitli olursa araç söyler: sabunlaştırmadaki gibi ekstraksiyona alkali besle.',
          'Organic holds at most, uyarı aldığın yükleme sınırıdır. Ekstraktan üreticisinden ya da bir izotermden al; SX staging aracı izotermle çalışır.',
          'Sürüklenme, sen girene kadar kapalıdır. Rafinatla giden organiği organik tankı tamamlar, koalesör bir kısmını geri getirir.',
        ]} />
        <p>Her kademenin %&apos;si senin girdiğin değerdir; pH veya yüklemeye göre kendiliğinden değişmez.</p>
      </Sec>

      <Sec id="dosing" title="Asit ve alkali dozu">
        <Ul items={[
          <>Asit veya alkali beslemesine sağ tıkla ve <B>Find the flow for me</B> bölümüne git. İstediğin serbest asidi ve bakılacak akımı seç, sonra <B>Set the flow</B>.</>,
          'Hedef beslemede kalır. Sonradan bir verimi veya debiyi değiştirirsen Checks hedeften saptığını söyler.',
          <>Checks içindeki <B>Adjust all</B>, hedefi olan bütün beslemeleri birlikte ayarlar; çünkü biri çoğu zaman sonrakinin çözeltisini değiştirir.</>,
          'Hedef pH değil, g/L serbest asittir. Sülfürik asitte 0,05 g/L kabaca pH 3 demektir.',
        ]} />
      </Sec>

      <Sec id="sheets" title="Büyük tesiste sayfalar">
        <Ul items={[
          <>Çizimin altındaki <B>+ Sheet</B>, hesap tablosundaki gibi yeni sayfa ekler. Adını değiştirmek için çift tıkla, sıralamak için sürükle, diğer seçenekler için sağ tıkla.</>,
          'Ekipman taşımak için Shift basılıyken etrafına çerçeve çiz, sonra birine sağ tıklayıp sayfayı seç. Akımları bağlı kalır.',
          'Başka sayfaya giden akım, o sayfanın adını taşıyan kesikli bir etikette biter. Oraya gitmek için etikete tıkla.',
          <><B>Whole plant</B> her şeyi yine tek tuvalde gösterir. Her sayfanın kendi yerleşimi vardır; sayfada bir üniteyi oynatmak bütün tesisi değiştirmez.</>,
          <><B>Overview</B> sayfaları blok olarak, her birinde tesise gireni ve çıkanı gösterir.</>,
          'Denge her zaman bütün tesisi kapsar. Akım tablosu ve kontroller açık sayfayla sınırlanabilir.',
          'Make PFD, her sayfa için bir çizim sayfası açar ve bunları sayfa dışı bağlantılarla birleştirir. PDF raporu hepsini gösterir.',
        ]} />
        <p>Sayfa silmek ekipmanı asla silmez; ekipman önceki sayfaya geçer.</p>
      </Sec>

      <Sec id="ions" title="İyonlar: sülfat, klorür">
        <p>İzlemek istediğinde bir beslemeye SO4, Cl veya başka bir iyon ekle. Eklemezsen denge eskisi gibi çalışır.</p>
        <Ul items={[
          <><B>SO4</B> ve <B>Cl</B>, metallerin tuttuğu iyonlardır. Serbest asit H2SO4 veya HCl içinde kalır; toplam sülfat SO4 artı 0,979 × H2SO4 olur.</>,
          'Tepkimeye giren asit iyonunu metallere bırakır. Ekstraksiyon ve elektrokazanım onu yeniden aside çevirir.',
          'Beslemedeki "Set SO4 to balance the metals", girdiğin metallere ait miktarı doldurur.',
          'Çöktürme ünitesinde iyonun ne kadarının katıyla gittiğini gir: jips sülfatı çıkarır, kostikle yapılan hidroksit çıkarmaz. Kristaller, metallerine ait iyonu alır.',
          'Her akım iyon dengesini eq/L olarak gösterir. Fark varsa ya kostikteki Na gibi listede olmayan bir iyon ya da yanlış bir rakam vardır.',
        ]} />
      </Sec>

      <Sec id="loops" title="Geri dönüşler ve kapalı döngüler">
        <p>Bir çıkışı öndeki bir üniteye bağla, araç döngüyü çözer. <B>Recycles</B> sekmesi her geri dönen akımı ve üniteye girendeki payını listeler. <B>Tank</B> ve <B>Bleed</B>, hatta tek tıkla birer tane koyar.</p>
        <p>Organik, elektrolit veya rafinat havuzu devresinde hiçbir beslemenin belirlemediği bir debi döner. Döngüye bir <B>depolama tankı</B> veya <B>havuz</B> koy ve sabit tutacağı debiyi gir.</p>
        <Ul items={[
          'Az gelirse tank tamamlar, çok gelirse tahliye eder. İkisi de sonuçlarında görünür.',
          'Sabit tutulan bir derişimle bileşen de ekler veya tahliye eder; örneğin elektrolitte 180 g/L asit.',
          'Döngüye giren ve çıkış yolu olmayan safsızlık sonsuza kadar birikir. Gerçek tesisteki gibi, ayırıcıyla (splitter) bir tahliye ver.',
        ]} />
      </Sec>

      <Sec id="heat" title="Sıcaklık ve ısı">
        <p>Akımlar ortak bir sıcaklıkta karışır. <B>Outlet temperature</B> girersen ünite, buharlaşma dahil verilecek veya alınacak ısıyı kW olarak gösterir. Boş bırakırsan sıcaklık girenlerden çıkar.</p>
        <p>Özgül ısılar: su 4,18, organik 2,0, katı 0,9, gaz 1,0, buhar 1,9 kJ/kg K; buharlaşma ısısı 25 °C&apos;de 2.442 kJ/kg.</p>
      </Sec>

      <Sec id="energy" title="Buhar, elektrik ve asit">
        <p>Canlı buharı bir tanka bağla; çözelti kaynayana kadar orada yoğuşur. <B>Buhar kazanı</B> yakıtını hesaplar, <B>atık ısı kazanı</B> sıcak gazı kullanır, <B>buhar türbini</B> ürettiği elektriği ve çıkan buharın durumunu hesaplar.</p>
        <p><B>Sülfürik asit tesisi</B>, kükürdü veya SO2&apos;yi asit ve buhara çevirir. Akım tablosunun üstündeki satır bütün tesisin ısısını, yakıtını, harcanan ve üretilen elektriği toplar.</p>
        <p>Türbin işi IAPWS-IF97 buhar tablolarına göredir. Akımlar buharı tek bir özgül ısıyla taşır; bu yüzden ısıları tablolardan yaklaşık %3&apos;e kadar sapabilir.</p>
      </Sec>

      <Sec id="results" title="Sonuçlar">
        <Dl rows={[
          ['Stream table', 'Var olan her faz için bir sütun, sonra her bileşen için sıvıda g/L ve bütün fazlarda kg/h. ≈, onaylanmamış değeri olan bir üniteden çıkan akımı gösterir.'],
          ['Solids SG, Pulp, Pulp SG', 'Kuru katının yoğunluğu, sıvı ile katının toplam hacmi ve bu karışımın yoğunluğu.'],
          ['In / out of the plant', 'Harcanan veya oluşan, yığında kalan ve tankların tamamladığı dahildir; bu yüzden iki taraf her bileşende eşittir. Katılar bu düzeltme olmadan gösterilir.'],
          ['Ünite sonuçları', 'Üniteye sağ tıkla: ısı, güç, yakıt, harcanan veya oluşan asit, tamamlama.'],
          ['Hat üstünde veriler', <>Hatta sağ tıkla ve <B>Show on the line</B> altında gösterilecekleri seç: debi, % katı, SG, pH, bir metalin g/L veya kg/h değeri ya da kendi metnin. Hattın yanında bir kutu çıkar; istediğin yere sürükle. <B>Show the same on every line</B> bunu bütün tesiste tekrarlar.</>],
          ['Çizgi renkleri', 'Sulu mavi, organik turuncu, katı ve pülp kahverengi, gaz gri ve kesikli. Rengi akımın ayarından değiştirebilirsin; denge buna bağlı değildir.'],
        ]} />
      </Sec>

      <Sec id="reports" title="Raporlar">
        <Ul items={[
          <><B>File, Export to Excel</B>: denge, akımlar, ünite sonuçları ve ayarlar metrik birimde sayı olarak, varsayımlarla birlikte.</>,
          <><B>File, Print or save as PDF</B>: çizim ve aynı tablolar. Yazıcı olarak &ldquo;Save as PDF&rdquo; seç.</>,
          <><B>Make PFD</B>: bu dengeye bağlı, akım tablolu bir çizim.</>,
        ]} />
      </Sec>

      <Sec id="old" title="Eski akım şemaları">
        <p>1.0 sürümünden önceki akım şemaları ilk hesap yöntemini korur; o yöntem bütün fazları karıştırıp yüzdelerle bölüyordu. <B>Compare the figures</B> iki sonucu yan yana gösterir. Sen geçmeden hiçbir şey değişmez, Ctrl+Z eski yöntemi geri getirir.</p>
      </Sec>

      <Sec id="messages" title="Mesajlar">
        <Dl rows={[
          ['Builds up without end', 'Mesaj neyin, hangi ünitelerde biriktiğini söyler. Döngüye giriyor ama çıkış yolu yok. Tahliye ekle; dolaşan çözelti için debisi sabit bir tank koy. O zamana kadar rakam gösterilmez.'],
          ['Holds too little SO4', 'Sülfattan asit oluşuyor ama beslemelerdeki sülfat metallere yetmiyor. Beslemelerin SO4 değerini gir.'],
          ['Needs more acid', 'Tepkime gelenden fazla asit istiyor. Metaller yine girdiğin gibi tepkimeye girer; asit beslemesini artır.'],
          ['Too little liquor', 'Girdiğin % katı için yeterli sıvı yok. Akım daha kuru çıkar.'],
          ['Receives no organic', 'Organik beslemenin sıvısını Organic yap.'],
          ['Would freeze', 'Akımdaki ısının izin verdiğinden çok su buharlaşıyor. Çıkış sıcaklığı gir.'],
        ]} />
      </Sec>

      <Sec id="keys" title="Kısayollar">
        <Dl rows={[
          ['Ctrl+Z, Ctrl+Y', 'Geri al, yinele'], ['Fare tekeri, + −, 0', 'Yakınlaştır, uzaklaştır, hepsini göster'], ['Boş alanı sürükle', 'Görünümü kaydır. Ekipman üstündeyken boşluk tuşunu basılı tut.'],
          ['Shift+tık', 'Birkaç ünite seç. Shift+sürükle çerçeve çizer, Ctrl+A hepsini seçer.'], ['Ctrl+C, V, D', 'Kopyala, yapıştır, çoğalt; aradaki akımlarla birlikte'], ['Ok tuşları, Delete', 'Seçileni taşı veya sil'],
        ]} />
      </Sec>

      <Sec id="limits" title="Sınırlar">
        <Ul items={[
          'Dönüşümleri sen girersin. Araç denge, kinetik, pH veya çözünürlük hesaplamaz.',
          `Her fazın bir yoğunluğu vardır: t/m³ olarak sulu ${c(DENS.aq)}, organik ${c(DENS.org)}, katı ${c(DENS.sol)}; Project settings içinde değiştirebilirsin. Her katı beslemenin kendi SG'si olabilir; liç, çöktürme, fırın veya zenginleştirmeden çıkan katının da.`,
          'Sıvının hacmi, içinde bir şey çözününce değişmez. Katının hacmi çözününce veya oluşunca değişir; orada kapanması gereken kütledir.',
          'Tane boyutu, tepkime ısısı ve ısı kaybı yoktur. Organik ile sulu faz arasındaki sürüklenme, sen girene kadar sıfırdır.',
          'NaOH, kireç veya MgO gibi alkaliler ile asit, bir çözeltide buluştukları yerde birbirini nötrleştirir. Alkalinin geride bıraktığı metali izlemek için Na, Ca veya Mg ekle. H2O2 ve diğer reaktifler miktar olarak izlenir; ne yaptıkları her ünitenin ayarındadır, katıları “Solids formed” içindedir.',
          'Hazır akım şemaları yuvarlak örnek rakamlar içerir, tesis verisi değildir. Ekipman boyutlandırmadan önce kendi deneylerini kullan.',
        ]} />
        <H>Neyle kontrol edildi</H>
        <p>Her sürümden önce her ünite türü için elle çözülmüş örnekler ve CCD yıkama aracıyla karşılaştırma çalıştırılır.</p>
      </Sec>
    </Guide>
  )
}
