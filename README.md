# XO Ses & Işık Operasyon Yönetim Merkezi

Bu proje otel içi ve dışı mekanlarda ses, ışık ve görsel operasyonları yönetmek, etkinlik takvimi oluşturmak, haftalık personel atamaları yapmak, envanter takibini sağlamak ve arıza bildirimlerini kayıt altında tutmak için geliştirilmiştir.

Tarayıcılar üzerinden çalışan mevcut PWA (Progressive Web Application) yapısının yanı sıra, **Tauri** entegrasyonuna tam uyumlu olacak şekilde geliştirilmiştir ve istenildiği takdirde yerel bir Microsoft Windows masaüstü uygulaması (.exe / .msi) haline dönüştürülebilir. Kod blokları, IndexedDB/Dexie veritabanı standartlarını kullandığı için masaüstünde de yerel kalitede, sorunsuz biçimde çalışmaktadır.

---

## 🛠️ Masaüstü Sürümü (.EXE) İçin Tauri Geliştirme Gereksinimleri

Projeyi Windows'ta kendi başına derlenebilen bağımsız bir program haline getirmek istiyorsanız, makinenizde şu araçların yüklü olması şarttır:

1. **[Node.js](https://nodejs.org/tr/)**: Uygulamanın önyüz (React/Vite) altyapısı için (V16+ LTS Sürümü).
2. **[Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)**: Kurulum esnasında "C++ ile masaüstü geliştirme (Desktop development with C++)" paketini ve sağ listeden "Windows 10/11 SDK" bileşenini aktif edin.
3. **[Rust Başlatıcısı (rustup)](https://rustup.rs/)**: Tauri'nin omurgasını oluşturan C++ tabanlı Rust motoru. Kurulum asistanı üzerinden `(1) Proceed with installation (default)` yönergeleriyle yükleyin.
4. **[WebView2](https://developer.microsoft.com/en-us/microsoft-edge/webview2/)**: Windows 11 üzerinde genelde hazır gelse de, eğer hata alınırsa Evergreen Bootstrapper ile sisteme yükleyin.

> **Tavsiye:** Tüm kurumlari bitirdikten sonra (path değişkenlerinin oturması için) bilgisayarınızı ya da komut penceresini (terminali) **kapatıp yeniden başlatın**.

---

## 🚀 Proje Kurulumu ve Geliştirme

Projeyi klasöre indirip içine girdikten sonra çalıştırılması gereken standart terminal komutları şunlardır:

### 1. Bağımlılıkları İndirme
```bash
npm install
```

### 2. Web Test Modu (Sadece Tarayıcı)
Standart React geliştirmelerini yapıp anlık test etmek için:
```bash
npm run dev
```
Tarayıcınızı açıp, işlemleri `http://localhost:5173` adresi üzerinden görüntüleyebilirsiniz.

---

## 🖥️ Tauri ile Masaüstüne Taşınması

Projenin temel Vite ayarlamaları yapılmış, gerekli kütüphaneler (`@tauri-apps/api`) altyapıya indirilmiştir. Ancak Tauri'nin klasörlerini ilk defa kendi üretim sisteminizde yaratmak için bir kez **init** başlatmalısınız.

### A) İlk Kurulum ve Rust Mimarisi Açılışı
```bash
npx tauri init
```
> *(Terminalde size proje detaylarınızı soracaktır:)*
> * App name: **SLOps**
> * Window title: **Ses & Işık Operasyon Merkezi**
> * Where are your web assets: **../dist**
> * What is the url of your dev server: **http://localhost:5173**

### B) Masaüstü Uygulaması Testi
Tauri başlatıldıktan sonra "Masaüstü Geliştirici" boyutunda derlemek için şu komutu girin:
```bash
npx tauri dev
```
Bu işlem Rust derleyicisini harekete geçirerek bağımsız, özel bir Windows Uygulaması açar ve değişiklikler bu pencere içinde tarayıcı gerektirmeden gösterilir.

### C) Nihai Kurulum Dosyalarını (.EXE veya .MSI) Çıkarma
Uygulamanızı tam sürüm paketleyip "Setup.exe" yapmak istediğinizde:
```bash
npm run build
npx tauri build
```
Rust indirmelerinden ve C++ derlemelerinden ötürü bu işlem uzun sürecektir. İşlem bitiminde oluşan hazır program kurulum dosyalarınız genellikle **`src-tauri/target/release/bundle/msi/`** (veya nsis) klasörünün içerisine kayıt edilir.
