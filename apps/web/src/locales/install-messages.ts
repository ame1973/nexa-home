export const installEn = {
  installApp: "Install app",
  installTitle: "Install Nexa Home",
  installBrowser:
    "Use your browser menu to install this app or add it to your home screen. Availability depends on the browser.",
  installApple:
    "On iPhone or iPad, open this page in Safari, tap Share, then choose Add to Home Screen.",
  installPrivacy:
    "This shortcut does not cache services for offline use. A connection and any required sign-in are still needed.",
} as const;
type InstallMessages = Record<keyof typeof installEn, string>;
export const installZhHant: InstallMessages = {
  installApp: "安裝應用程式",
  installTitle: "安裝 Nexa Home",
  installBrowser:
    "使用瀏覽器選單安裝此應用程式，或將它加入主畫面。可用選項依瀏覽器而異。",
  installApple:
    "在 iPhone 或 iPad 上，使用 Safari 開啟此頁，點選分享，再選擇「加入主畫面」。",
  installPrivacy:
    "此捷徑不會為離線使用快取服務資料；仍須連線，並依站台設定登入。",
};
export const installZhHans: InstallMessages = {
  installApp: "安装应用",
  installTitle: "安装 Nexa Home",
  installBrowser:
    "使用浏览器菜单安装此应用，或将其添加到主屏幕。可用选项因浏览器而异。",
  installApple:
    "在 iPhone 或 iPad 上，使用 Safari 打开此页面，点击分享，再选择「添加到主屏幕」。",
  installPrivacy:
    "此快捷方式不会缓存服务数据供离线使用；仍需联网，并按站点设置登录。",
};
export const installJa: InstallMessages = {
  installApp: "アプリをインストール",
  installTitle: "Nexa Home をインストール",
  installBrowser:
    "ブラウザーのメニューからアプリをインストールするか、ホーム画面に追加します。利用できる項目はブラウザーによって異なります。",
  installApple:
    "iPhone または iPad では、Safari でこのページを開き、共有から「ホーム画面に追加」を選びます。",
  installPrivacy:
    "このショートカットはオフライン用にサービスデータを保存しません。接続と、必要に応じたログインが必要です。",
};
export const installKo: InstallMessages = {
  installApp: "앱 설치",
  installTitle: "Nexa Home 설치",
  installBrowser:
    "브라우저 메뉴에서 앱을 설치하거나 홈 화면에 추가하세요. 사용 가능한 항목은 브라우저마다 다릅니다.",
  installApple:
    "iPhone 또는 iPad의 Safari에서 이 페이지를 열고 공유를 누른 다음 홈 화면에 추가를 선택하세요.",
  installPrivacy:
    "이 바로가기는 오프라인용 서비스 데이터를 저장하지 않습니다. 연결과 필요한 경우 로그인이 필요합니다.",
};
export const installEs: InstallMessages = {
  installApp: "Instalar aplicación",
  installTitle: "Instalar Nexa Home",
  installBrowser:
    "Usa el menú del navegador para instalar la aplicación o añadirla a la pantalla de inicio. Las opciones dependen del navegador.",
  installApple:
    "En iPhone o iPad, abre esta página en Safari, pulsa Compartir y elige Añadir a pantalla de inicio.",
  installPrivacy:
    "Este acceso directo no guarda servicios para uso sin conexión. Se necesita conexión y, si corresponde, iniciar sesión.",
};
export const installFr: InstallMessages = {
  installApp: "Installer l’application",
  installTitle: "Installer Nexa Home",
  installBrowser:
    "Utilisez le menu du navigateur pour installer l’application ou l’ajouter à l’écran d’accueil. Les options dépendent du navigateur.",
  installApple:
    "Sur iPhone ou iPad, ouvrez cette page dans Safari, touchez Partager, puis choisissez Sur l’écran d’accueil.",
  installPrivacy:
    "Ce raccourci ne met pas les services en cache pour un usage hors ligne. Une connexion et, si nécessaire, une authentification restent requises.",
};
export const installDe: InstallMessages = {
  installApp: "App installieren",
  installTitle: "Nexa Home installieren",
  installBrowser:
    "Installiere die App über das Browsermenü oder füge sie zum Startbildschirm hinzu. Die Möglichkeiten hängen vom Browser ab.",
  installApple:
    "Öffne diese Seite auf dem iPhone oder iPad in Safari, tippe auf Teilen und wähle Zum Home-Bildschirm.",
  installPrivacy:
    "Diese Verknüpfung speichert keine Dienste für die Offline-Nutzung. Eine Verbindung und gegebenenfalls eine Anmeldung bleiben erforderlich.",
};
export const installPtBR: InstallMessages = {
  installApp: "Instalar aplicativo",
  installTitle: "Instalar o Nexa Home",
  installBrowser:
    "Use o menu do navegador para instalar o aplicativo ou adicioná-lo à tela inicial. As opções dependem do navegador.",
  installApple:
    "No iPhone ou iPad, abra esta página no Safari, toque em Compartilhar e escolha Adicionar à Tela de Início.",
  installPrivacy:
    "Este atalho não armazena serviços para uso off-line. Uma conexão e, quando necessário, o acesso à conta continuam sendo exigidos.",
};
export const installRu: InstallMessages = {
  installApp: "Установить приложение",
  installTitle: "Установить Nexa Home",
  installBrowser:
    "Используйте меню браузера, чтобы установить приложение или добавить его на главный экран. Доступные действия зависят от браузера.",
  installApple:
    "На iPhone или iPad откройте страницу в Safari, нажмите «Поделиться» и выберите «На экран Домой».",
  installPrivacy:
    "Этот ярлык не сохраняет сервисы для работы без сети. Подключение и, при необходимости, вход по-прежнему требуются.",
};
export const installAr: InstallMessages = {
  installApp: "تثبيت التطبيق",
  installTitle: "تثبيت Nexa Home",
  installBrowser:
    "استخدم قائمة المتصفح لتثبيت التطبيق أو إضافته إلى الشاشة الرئيسية. تختلف الخيارات حسب المتصفح.",
  installApple:
    "على iPhone أو iPad، افتح الصفحة في Safari، واضغط مشاركة، ثم اختر الإضافة إلى الشاشة الرئيسية.",
  installPrivacy:
    "لا يخزن هذا الاختصار بيانات الخدمات للاستخدام دون اتصال. يظل الاتصال وتسجيل الدخول عند الحاجة ضروريين.",
};
export const installHi: InstallMessages = {
  installApp: "ऐप इंस्टॉल करें",
  installTitle: "Nexa Home इंस्टॉल करें",
  installBrowser:
    "ऐप इंस्टॉल करने या उसे होम स्क्रीन पर जोड़ने के लिए ब्राउज़र मेनू का उपयोग करें। उपलब्ध विकल्प ब्राउज़र पर निर्भर हैं।",
  installApple:
    "iPhone या iPad पर यह पृष्ठ Safari में खोलें, शेयर पर टैप करें और होम स्क्रीन पर जोड़ें चुनें।",
  installPrivacy:
    "यह शॉर्टकट ऑफ़लाइन उपयोग के लिए सेवाओं का डेटा संग्रहित नहीं करता। कनेक्शन और आवश्यक होने पर साइन इन करना अब भी ज़रूरी है।",
};
