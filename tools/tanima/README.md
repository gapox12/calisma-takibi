# El yazısı tanıma: eğitim ve sınav araçları

Notlardaki işlem okuyucusunun küçük ağı (`page/index.html` içinde `const MD=...`) bu dosyalarla eğitildi. Program çalışırken bunlara gerek yok; yalnızca ağı yeniden eğitmek için duruyorlar.

## Veri ve lisans

Ağırlıklar, Google'ın **MathWriting** veri kümesindeki el yazılarıyla eğitildi:

> Philippe Gervais, Asya Fadeeva, Andrii Maksai. *MathWriting: A Dataset For Handwritten Mathematical Expression Recognition.* 2024. https://github.com/google-research/google-research/tree/master/mathwriting

Veri kümesinin lisansı [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/): kaynak gösterilir, **ticari amaçla kullanılamaz**, türetilenler aynı lisansla paylaşılır. Bu yüzden sayfadaki ağ ağırlıkları (`MD` ve `RL`) da CC BY-NC-SA 4.0 altındadır. Program satılacaksa ağ başka veriyle yeniden eğitilmelidir. Veri kümesinin kendisi bu depoda yoktur.

## Yeniden eğitme

Gerekenler: Python, `numpy`, `torch` (işlemci sürümü yeter), `gcc`, Node. Arşivi aç, `MATHWRITING` ortam değişkenine klasörünü yaz ve ayrı bir çalışma klasöründen çalıştır (`PYTHONPATH` bu klasör).

1. `gcc -O3 -shared -fPIC -o ras.so ras.c -lm` ve `gcc -O3 -shared -fPIC -o hiz.so hiz.c -lm`
2. `oku.py train test valid`: InkML dosyalarını dizilere çevirir.
3. `ilk.py`: etiketli tek işaretlerle ilk ağ (`m0.pt`).
4. `ayir.py`: ağ ile ifadeleri işaretlere böler; `uzuv.py` nadir işaretli ifadeleri öne alır. `tur.py` ile ara ağlar eğitilir.
5. `egit.py m3.pt 9000`: son ağ. `cikar.py m3.pt m3.json`: sayfadaki 8 bitlik biçim.
6. `iliski_v.py`, `iliski_t.py`: satır içi / üst / alt ilişkisi (`iliski.json`).
7. `node yerlestir.js m3.json iliski.json`

## Sınavlar

`sinav.py`, `sinavtrig.py` ve `sinavdrs.py`, eğitimde kullanılmayan yazılardan sınav satırları kurar. `node sinav.js <sayfa.html> <sınav.json> [ayrıntı]` ve `node sinavdrs.js <sayfa.html> [ayrıntı] <sınav.json>` sayfanın kendi okuyucusunu bunlarla dener. `node sinavcok.js <sayfa.html> <sınav.json> <sayfa sayısı>` aynı satırları alt alta, yakın aralıkla ve farklı boylarda dizer. `denk.py` ile `node sinavdenk.js <sayfa.html> <sınav.json> <ders> 1`, denklem kurarken (`y =`, `y' =`) programın sayfaya bir şey yazmadığını dener.
