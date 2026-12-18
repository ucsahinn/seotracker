# Değişiklik günlüğü

Her sürümde eklenen yenilikler ve düzeltmeler, en yeni sürümden başlayarak listelenir.

## Sürüm numaraları

- **Alpha:** 1.0 gelene kadar tüm sürümler 0.x Alpha'dır.
- **Numara:** 0.MINOR.PATCH biçimindedir. Kullanıcının fark ettiği yeni bir özellik ikinci numarayı artırır (0.7.1 → 0.8.0); yalnızca düzeltme içeren sürüm üçüncü numarayı artırır (0.8.1 → 0.8.2).
- **Az giriş:** Bu dosyada yalnızca kullanıcıların fark edeceği dönüm noktaları için yeni giriş açılır. Şu an üç giriş var: 0.2.1, 0.4.3 ve 0.8.8.
- **Küçük düzeltmeler:** Küçük düzeltme sürümü yeni giriş açmaz. Düzeltme mevcut girişe eklenir ve giriş en yeni sürümün numarasını ve tarihini alır (0.8.1 girişine 0.8.2 düzeltmesi eklenince giriş 0.8.2 olur).
- **Etiket:** GitHub etiketi `v` ve sürüm numarasından oluşur (`v0.8.0`).
- **Yayınlanmamış:** Henüz yayımlanmayan değişiklikler `## [Yayınlanmamış]` başlığında toplanır. Yayın gününde bu başlık sürüm numarası ve tarihle değiştirilir; uygulamadaki sürüm notları bu bölümü göstermez.
- **Araç ve adımlar:** Sürüm numarasını `scripts/bump-version.mjs` taşır. Tam yayın adımları [docs/RELEASING.md](./docs/RELEASING.md) dosyasındadır.

### Eski etiket → Sürüm

0.0.0 ile 0.4.3 arasındaki sürümler ilk yayımlandığında 2.x numarasıyla etiketlendi; numaralar sonradan 0.x olarak yeniden verildi. GitHub'da bu sürümler eski etiketleriyle durur. Aşağıdaki tabloda her etiketin hangi girişte okunacağı yazar.

| Eski etiket | Sürüm                                  |
| ----------- | -------------------------------------- |
| v2.0.0      | 0.2.1 (0.0.0 bu girişte birleştirildi) |
| v2.1.0      | 0.2.1 (0.1.0 bu girişte birleştirildi) |
| v2.2.0      | 0.2.1 (0.2.0 bu girişte birleştirildi) |
| v2.2.1      | 0.2.1                                  |
| v2.3.0      | 0.4.3 (0.3.0 bu girişte birleştirildi) |
| v2.4.3      | 0.4.3                                  |
| v0.5.0      | 0.8.8 (0.5.0 bu girişte birleştirildi) |
| v0.6.0      | 0.8.8 (0.6.0 bu girişte birleştirildi) |
| v0.7.0      | 0.8.8 (0.7.0 bu girişte birleştirildi) |
| v0.7.1      | 0.8.8 (0.7.1 bu girişte birleştirildi) |
| v0.8.0      | 0.8.8 (0.8.0 bu girişte birleştirildi) |
| v0.8.1      | 0.8.8 (0.8.1 bu girişte birleştirildi) |
| v0.8.2      | 0.8.8 (0.8.2 bu girişte birleştirildi) |
| v0.8.3      | 0.8.8 (0.8.3 bu girişte birleştirildi) |
| v0.8.4      | 0.8.8 (0.8.4 bu girişte birleştirildi) |
| v0.8.5      | 0.8.8 (0.8.5 bu girişte birleştirildi) |
| v0.8.6      | 0.8.8 (0.8.6 bu girişte birleştirildi) |
| v0.8.7      | 0.8.8 (0.8.7 bu girişte birleştirildi) |
| v0.8.8      | 0.8.8                                  |

**v2.4.3 veya daha eski bir Windows kurulumunuz varsa:** Eski güncelleyici 0.x numarasını daha küçük sayıp yeni sürüm olarak görmez, bu yüzden kendiliğinden güncellenmez. En son sürümün kurulum dosyasını GitHub sürüm sayfasından bir kez elle çalıştırın. Verileriniz ve Google bağlantılarınız korunur. Sonraki güncellemeler her zamanki gibi gelir.

## [Yayınlanmamış]

### 🔎 Site denetimi

- **Bağlantı metinleri:** Denetimin **Sayfalar** sekmesinde bir sayfanın iç bağlantı sayısına tıklayınca **Bağlantı metinleri** penceresi açılır. Metinler yeni denetimlerde sayfa başına en çok 100 iç bağlantı için kaydedilir; eski denetimlerde yoktur.
- **Ajan aracı:** MCP `get_audit_pages` aracına isteğe bağlı `includeAnchors` girdisi eklendi; her sayfanın iç bağlantılarını metinleriyle döndürür.
- **Denetim geçmişi:** Liste daha hızlı açılır ve karşılaştırma kararı denetimle birlikte saklanır (göç 0077). Kullanılmayan ücretli kelime verisi sütunları kaldırıldı (göç 0076). Göçler güncellemede kendiliğinden çalışır, elle bir şey yapmanız gerekmez.
- **Daha açık hata:** Denetim başlatılırken alan adı bulunamazsa DNS hatası daha anlaşılır yazılır.

### 🛠️ Düzeltmeler

- Kaydedilmemiş değişikliklerle sayfadan ayrılma ve 500 sayfadan büyük tarama onayları tarayıcı kutusu yerine uygulama içi pencereyle sorulur.
- Dizin kapsamı sayıları ve URL Denetimi kotası doğru hesaplanır.
- PageSpeed anahtarı kaydedilince kota kartı yenilenir.

## [0.8.8] Alpha — 2026-11-12

Bu giriş 0.5.0'dan 0.8.8'e kadar gelen yenilikleri ve düzeltmeleri toplar: site denetimi, pano, bildirimler ve altı dilin yanında daha doğru veriler ve daha okunaklı ekranlar.

### ✨ Öne çıkanlar

- **Yeni site denetimi:** 202 kuralla sitenizi sayfa sayfa ve bütün olarak inceler.
- **Dürüst sonuçlar:** Ölçemediği bir şeyi "geçti" saymaz; veri yoksa bunu açıkça söyler.
- **Sıralı yapılacaklar:** Google'dan en çok ziyaretçi getiren sayfaların sorunları öne çıkar.
- **Altı dil:** Uygulamayı Türkçe, İngilizce, Almanca, Fransızca, İtalyanca ve Portekizce kullanabilirsiniz.
- **Haberler:** Duyurular ve bildirimlerle yeni sürümleri ve önemli gelişmeleri kaçırmazsınız.

### 🔎 Site denetimi

- **Güvenlik kontrolleri:** Sitenizin güvenlik ayarları ile SSL sertifikasının ve alan adının bitiş tarihi kontrol edilir.
- **E-posta kayıtları:** E-postalarınızın başkaları tarafından sizin adınıza gönderilmesini engelleyen kayıtlar denetlenir.
- **Yapay zekâ botları:** Sitenizin ChatGPT ve Claude gibi yapay zekâ botlarına açık olup olmadığını görürsünüz.
- **Hız bulguları:** Hız ölçümü açıksa sitenizi yavaşlatan sorunlar, tahmini kazançlarıyla listelenir.
- **Önizlemeler:** Sayfanızın Google'da, paylaşımlarda ve telefonda nasıl görüneceğini önceden görürsünüz.
- **Puan geçmişi:** Denetimler arasında nelerin düzeldiğini izler, yenilenen raporu indirirsiniz.

### 📊 Pano ve raporlar

- **Sıradaki adımlar:** Panoda kurulumu tamamlamanız için kısa bir görev listesi ve hazırlık puanı bulunur. Bu puan SEO başarısı değildir.
- **Hazır raporlar:** Yapay zekâ asistanınız denetim, arama ve Analytics verilerinizden iyileştirme raporu hazırlar.
- **Denetim ilerlemesi:** Denetim sürerken geçen süreyi ve ilerlemeyi, bitince kısa bir özeti görürsünüz.
- **Rapor türleri:** Arama raporları ile site denetimi raporları ayrı gösterilir; türü bilinmeyen eski raporlar açıkça belirtilir.
- **Rapor tarihleri:** Arama raporu seçtiğiniz tarihleri korur; eksik verileri ve sonradan değişebilecek ölçümleri açıklar.
- **Denetim kaynakları:** Denetim raporu hangi trafik ve hız verilerinin gerçekten kullanıldığını söyler.
- **Eksiksiz Google verisi:** Google'ın sunduğu tüm satırlar alınır; verinin ne zaman alındığını görürsünüz. Sıralama arşivi sayfa açıkken ilerler, yarım kalan günler eksik olarak belirtilir.

### 🔔 Bildirimler ve duyurular

- **Bildirim merkezi:** Denetim sonuçları, yeni sürümler ve Google bağlantı sorunları tek yerde toplanır.
- **Ses ve masaüstü:** Bildirim sesini ve masaüstü bildirimlerini ayrı ayrı açıp kapatabilirsiniz.
- **Windows bildirimleri:** Güncellemeler ve duyurular Windows'un bildirim alanında da görünür. Denetim bittiğinde veya başarısız olduğunda da Windows bildirimi gelir. Görev çubuğundaki simgenin menüsünden bu bildirimleri kapatabilirsiniz.
- **Duyurular:** Yeni haberler uygulamadaki Duyurular ekranında yayımlanır.

### 🪟 Windows

- **Ayarlar:** Windows ile birlikte açılmayı ve otomatik güncellemeyi Ayarlar'dan değiştirirsiniz.
- **Açılış ilerlemesi:** Uygulama hazırlanırken ve güncelleme inerken bir pencere yüzdeyi gösterir.
- **Net yönergeler:** Windows paketi ile Docker arasındaki farklar kılavuzda ve Yardım'da anlatılır.

### 🌍 Diller

- **Dil seçimi:** Ayarlar → Görünüm → Dil bölümünden dilinizi seçersiniz; sayı ve tarihler de ona uyar.
- **Kılavuz:** Kullanım kılavuzu, denetim kuralları ve sürüm notları altı dilde okunur.
- **Gizlilik:** seowatcher.io'da ölçüm yalnızca siz kabul ederseniz çalışır.
- **Gözden geçirilen çeviriler:** Ekran metinleri ve kılavuzlar altı dilde yeni ekranlara uyarlandı.
- **Çeviri düzeltmeleri:** Fransızca, Almanca, İtalyanca ve Portekizce ekranlarda yanlış çevrilmiş sütun ve kategori adları düzeltildi; Analytics rolü Google'daki adıyla "Görüntüleyici" olarak geçer.

### 🎨 Görünüm ve yardım

- **Açık tema:** Daha koyu zemin, daha açık kartlar ve daha belirgin turuncu vurgular okumayı kolaylaştırır.
- **Kartlar ve sayılar:** Özet kartları sadeleştirildi; değişen sayılar hareketi azaltma tercihinize uyar.
- **Yardım ve notlar:** Yardım ve sürüm notları ekranlarında aradığınız bilgiyi bulmak kolaylaştı.
- **Verinin renkleri:** Tıklama mavi, gösterim mor, tıklama oranı turkuaz, sıra hardal, oturum yeşil ve dönüşüm gül rengindedir. Kartlar ve grafikler iki temada da aynı, daha canlı renkleri kullanır.
- **Daha sakin ekranlar:** Kaynak, dönem ve güncellik kısa etiketlerle bir arada gösterilir. Uzun açıklamaları gerektiğinde açarsınız; kısa adlar ve belirgin düğmeler işlemleri kolaylaştırır.
- **Telefonda:** Kayıt listeleri telefonda tablo yerine okunaklı satırlar olarak görünür; sorgu adları ve etiketler artık kesilmez.
- **Tek görünüm:** Düğmeler, açılır bölümler, bildirim kutuları ve kartlar her ekranda aynı biçimdedir; tek sayfalık listelerde gereksiz sayfa düğmeleri gösterilmez.

### 🗂️ Projeler ve kayıtlar

- **Kayıtlı aramalar:** Sıralamalar kayıtlı listeniz üzerinden hesaplanır; yazım farkları ölçümleri ezmez, bilinmeyen sıra açıkça belirtilir.
- **Proje özeti:** Eksik arşiv günleri trafik kaybı sayılmaz; denetim özeti yalnızca projenizin sitesini gösterir.
- **Proje bilgisi:** Çakışan düzenlemelerde taslağınızı koruyup güncel metinle karşılaştırabilirsiniz.

### 🛠️ Düzeltmeler

- **Daha doğru denetim:** Gerçek sitelerdeki hatalar giderildi; karşılaştırmalar her denetimin kendi sayfalarını kullanır, başlatılamayan denetimin kaydı korunur. Denetim geçmişindeki hata açıklamaları da ekrana sığar. Denetim geçmişindeki sayılar hem sayfalardaki hem site genelindeki bulguları kapsadığını açıklar.
- **Menüler ve klavye:** Telefonda ekranlar, raporlar ve ülke listesi taşmaz; menüler ekrana sığar, klavye odağı açık pencerede kalır, Esc yalnızca üstteki listeyi kapatır ve yazdıklarınızı korur; ekran okuyucular seçimleri, Analytics ise kanal adlarını seçtiğiniz dilde bildirir. Telefonda güncelleme saati, rapor türü ve Sıralama takibi satırlarının etiketleri görünür.
- **Ekran düzeltmeleri:** Yardım’daki tanılama paketi sorunu daha iyi anlatır ve sayfa adreslerinizi içermez. Gerçek verilerle bulunan 25 sorun giderildi: pano, arama performansı, sıralama, kayıtlı kelimeler, Analytics, raporlar, denetim, ayarlar, bağlantılar, Yardım ve İngilizce çoğullar daha doğru görünür. Ekranlar gerçek verilerle iki kez daha, sayfaların alt kısımları da dahil incelendi. Panodaki denetim sayılarının neyi saydığı açık, sorun adları tamdır. Boş kayıtlı kelime listesi bunu hemen gösterir. Sıralama takibi ortalama sırayı belirtir; Yardım ve sayfa geçişleri menüdeki adlarla uyumludur. Panodaki oturum grafiğinin adı düzeltildi; sıralamalar seçili dönemin ortalaması olarak anlatılır. İngilizce, Almanca, Fransızca, İtalyanca ve Portekizce tekil ve çoğul ifadeler düzeltildi. Yapay zekâ asistanı aynı aramada birbiriyle yarışan sayfaları yeniden bulabilir.
- **Daha doğru sayılar:** Eksik ölçümler sıfır sayılmaz, sınırlı Analytics verisi kesin sonuç gibi sunulmaz; sıralamalar aynı tarihleri kullanır, öncelikli işler ve tahminlerin sınırları açıklanır, filtrelemek aylık kazanç tahminini değiştirmez. Fırsatlar, Google'ın gizlediği aramaları açıklar; 90 gün seçiliyken aynı süreye genişletmenizi önermez. Az ziyaretçili sitelerde de eksik veriyle gerçek sıfır birbirinden ayrılır. Analytics bilinmeyen ölçümü bir kez açıklar; boş tablolarda önceki ve sonraki sayfa düğmeleri görünmez. Fırsatlar az ziyaretçili sitelerde de sayfaları gerçek ölçümleriyle listeler. Öneri ortalama sıraya dayanıyorsa ve kazanç hesaplanamıyorsa kazanç bilinmiyor diye gösterilir.
- **Bağlantı durumu:** Mülk seçimi ile doğrulanmış erişim ayrıdır, hesap değişince eski sonuçlar güncel sayılmaz; yanıt vermeyen Google bağlantısı beklemede kalmaz, geçici hatada yeniden denemeniz, kapalı hizmette neyi açmanız gerektiği söylenir.
- **Kayıtların korunması:** Etiket ekleme ve kaldırma yarım kalmaz, kullanılan etiket silinmez; geçmiş veriler doğru mülkle tamamlanır ve bekleyen işler doğru sırada ele alınır.
- **Windows açılışı:** Çalışma dosyaları kullanıcı klasörüne yazılır; onarılan asistan bağlantısı yeniden açılışta korunur ve başlangıç kontrolü takılı kalmaz. Kullanılamayan Windows ayarı bağlantısı gizlenir. Uygulamaya döndüğünüzde siz yokken gelen bildirimler de açılır.
- **Site haritası ve robots.txt:** www'lu adrese yönlenen sitelerde robots.txt kuralları artık uygulanır; sıkıştırılmış site haritaları okunur ve yarım okunan site haritası tam sayılmaz.
- **Denetim tabloları:** Boş değerler sıralamada hep sonda kalır; Google'daki durum sekmesinde henüz sorulmamış sayfa sayısı doğru görünür ve dışa aktarım ekrandaki süzgeci izler.
- **Uzun aramalar:** Raporlarda ve kayıtlı kelimelerde uzun arama metinleri artık hata vermez.
- **Pano adımları:** Yapıldı olarak işaretlediğiniz adımlar ve süren denetim panoda da görünür; Yenile düğmesi Google'dan güncel veriyi alır.
- **Listeler ve seçimler:** Fırsatlar listesinde kazancı bilinmeyen satırlar sıralamada hep sonda kalır ve dışa aktarım ekrandaki sırayı izler. Ülke listesinde fareyle seçim tek tıklamayla çalışır. Analytics'te dönüşümü düşük sayfalar kutusu saydığı bütün sayfaları listeler; Sıralama takibinde Değişim sütunu sayfadan sayfaya kaybolmaz.
- **Windows güncellemesi:** Yarım kalan sessiz güncellemeden sonra uygulama yeniden açılır; doğrulanamayan güncelleme tekrar tekrar indirilmez. Bildirimler kapalıyken duyurular sorgulanmaz ve tanılama raporu dosya adlarınızı içermez.

### 🔒 Güvenlik

- **Güncel bileşenler:** Uygulamanın kullandığı bileşenlerdeki güvenlik açıkları kapatıldı.
- **Gizli anahtarlar:** Google bağlantı dosyanızı içeriği ekranda görünmeden kaydedebilirsiniz.
- **Asistan kurulumu:** Kurulum yönergeleri erişim anahtarınızı ekrana veya sohbete yazdırmanızı istemez.
- **Yerel erişim:** Uygulama yalnızca kendi adresine gelen istekleri yanıtlar; başka bir web sitesinin tarayıcınız üzerinden uygulamaya ulaşması engellenir.

## [0.4.3] Alpha — 2026-10-23

Windows'a tek tıkla kurulum geldi; seowatcher.io sitesi ve kullanım kılavuzu da yayında.

### ✨ Öne çıkanlar

- **Tek tıkla kurulum:** Docker veya terminal olmadan Windows'a tek dosyayla kurarsınız.
- **Kendiliğinden güncelleme:** Uygulama yeni sürümü indirir, doğrular ve kurar.
- **Site ve kılavuz:** seowatcher.io ve kullanım kılavuzu altı dilde yayında.

### 🪟 Windows

- **Kolay kurulum:** Dosyayı çalıştırın; gerekli her şeyi hazırlar ve tarayıcıyı açar. Kaldırırsanız verileriniz silinmez.
- **Görev çubuğu:** Uygulamayı görev çubuğundaki simgesinden yönetirsiniz.
- **Güncelleme:** Güncelle seçeneği ilerlemeyi gösterir; isterseniz güncellemeler kendiliğinden kurulur.
- **Kendini toparlar:** Beklenmedik bir kapanmada uygulama yeniden başlar, günlük dosyaları şişmez.
- **Onar ve bildir:** Yardım'daki Kurulumu onar açılış sorunlarını giderir; Sorunu bildir, kişisel bilgilerinizi gizleyerek hazır bir kayıt açar.

### 🧭 İlk kurulum

- **Sıfırdan başlayın:** Asistan kurulumunda Sıfırdan kurulum en üsttedir; tek kopyalama düğmesi yeter.
- **Google bağlantısı:** Ayarlar'da üç kısa adımda anlatılır.
- **Net geri bildirim:** Kaydetme, silme ve bağlantı işlemleri ne olduğunu söyler; silmeden önce sorar.

### 🌐 Site ve kılavuz

- **seowatcher.io:** Uygulamanın tanıtım sitesi altı dilde yayında.
- **Kullanım kılavuzu:** 20 sayfalık kılavuz altı dilde okunur.
- **Sorun giderme:** Sayfalar Belirti, Sebep ve Çözüm kutularıyla yazıldı.

### 🎨 Görünüm

- **Sade ekranlar:** Menü, ayarlar ve ilk kurulum ekranları sadeleştirildi.
- **Doğal Türkçe:** İki yüzden fazla ekran metni yeniden yazıldı.
- **Koyu tema:** Koyu tema varsayılandır; açık ve koyu tema siteyle uyumludur.

### 🛠️ Düzeltmeler

- **Google bağlantısı:** Yalnızca hizmet hesabıyla bağlı kurulumda çıkan yanlış "erişim anahtarı eksik" uyarısı kalktı.
- **Analytics:** Cihaz, kanal ve ülke adları Türkçe görünür; gelirde para birimi yazar; değişim yüzdeleri her yerde aynıdır.
- **Telefonda taşma:** Site denetimi ve Fırsatlar ekranları telefonda taşmaz.

## [0.2.1] Alpha — 2026-10-04

seowatcher'ın ilk sürümü: Google verilerinizi, site denetiminizi ve hız ölçümünüzü kendi bilgisayarınızda tek uygulamada toplar.

### ✨ Öne çıkanlar

- **Tek yerde veri:** Search Console, Analytics, site denetimi ve hız ölçümü tek uygulamada buluşur.
- **Site denetimi:** Sitenizdeki sorunları, etkilenen sayfaları ve denetim geçmişini görürsünüz.
- **Raporlar:** Denetim raporunu indirir ve yazdırırsınız.

### 📈 Arama performansı

- **Arama izleme:** Google'daki performansınızı ve kayıtlı kelimelerinizin sıralamasını izlersiniz.
- **Fırsatlar:** Sıralamanızı yükseltebilecek iyileştirme fırsatları listelenir.
- **Açık sınırlar:** Günlük Google hakkınız ve kalan hız ölçümü sayınız ekranda görünür.

### 🤖 Yapay zekâ asistanı

- **Kolay kurulum:** Kurulum istemini yapay zekâ asistanınıza yapıştırırsınız; gerisini o kontrol eder.
- **Gizli bilgi istemez:** Şifrelerinizi sohbete yapıştırmanızı istemez.
- **Codex desteği:** Codex için ayrı, tek komutluk bir yönerge vardır.

### 🎨 Görünüm ve erişim

- **Açık ve koyu tema:** Gözünüze uyan temayı seçersiniz.
- **Erişilebilirlik:** Klavye ve ekran okuyucuyla rahatça kullanılır.
- **Canlı ilerleme:** Denetim ilerlemesi kalan süre tahminiyle görünür; hareketi azaltma açıksa animasyon oynamaz.

### 🛠️ Düzeltmeler

- **Takılan denetimler:** Yarım kalan bir denetim artık yenisini başlatmanızı engellemez.
- **Daha doğru sonuçlar:** Sayfa derinliği, site haritası ve bağlantısız sayfalar daha doğru hesaplanır; http, https ve www farkları artık görünür.
- **Google hesabı:** Hesap veya mülk değişince eski projenin verileri karışmaz.
- **Bağlantı süresi:** Yaklaşık bir saat sonra yeniden bağlanma istenmesi sorunu giderildi.

### 🔒 Güvenlik

- **Güvenli raporlar:** İndirilen rapor, kötü niyetle hazırlanmış sayfalara karşı korunur.
