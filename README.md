# Arena Chess — 3D Fantastik Savaş Satrancı

Üyelik gerektirmeyen, tamamen tarayıcıda çalışan 3D satranç. İlerleme `localStorage`'da tutulur, **Yedekle / Yükle** ile `.json` olarak taşınır.

## Çalıştırma
`index.html` dosyasını tarayıcıda açmanız yeterli (derleme yok). Three.js ve chess.js CDN'den yüklenir, bu yüzden internet bağlantısı gerekir.
İsterseniz yerel sunucu: `python3 -m http.server` → `http://localhost:8000`

## Modlar
| Mod | Yetenek | İksir | Ödül |
|---|---|---|---|
| Klasik | Kapalı | Harcanmaz | Galibiyette az altın |
| Bulmaca | Kapalı | Harcanmaz | İlk çözümde altın + iksir |
| Arena Seferi | Açık | Her yetenek 1 🧪 | Aşama ödülü + yeni bölge |

## Mimari
| Dosya | Görev |
|---|---|
| `state.js` | Merkezi durum. **Sadece `profile`** kalıcıdır (localStorage/JSON). Şema doğrulama ve onarım burada. |
| `chessEngine.js` | chess.js'in tek sahibi; taş kimlik takibi, sıra devretme, AI (alfa-beta + süre bütçesi), mat çözücü. |
| `abilities.js` | 5 yeteneğin kuralları, hak/bekleme, hamle filtreleri. |
| `worldMap.js` | 5 bölge × 3 aşama, SVG harita, aşama zorlukları. |
| `puzzles.js` | Doğrulanmış mat bulmacaları ve çözüm denetimi. |
| `scene3D.js` | Prosedürel savaşçılar, bölge temaları, saldırı/kalkan animasyonları. |
| `app.js` | Arayüz, Web Audio sesleri, maç akışı. |

Senkronizasyon kuralı: tahtanın tek doğruluk kaynağı Engine içindeki chess.js örneğidir; State yalnızca salt-okunur bir kopya (`session.match`) alır. Kaydetme/yedek yükleme maçı asla değiştirmez.
