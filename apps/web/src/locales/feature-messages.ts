export const featureEn = {
  duplicateService: "Duplicate service",
  duplicateHint:
    "The copy is hidden and monitoring is off. Review its links before saving.",
  linkMode: "Open links using",
  linkModePrimary: "Primary URL",
  linkModeLan: "LAN URL",
  linkModeWan: "WAN URL",
  linkModeHint:
    "This browser only while signed in. Missing alternatives use the primary URL.",
} as const;

type FeatureMessages = Record<keyof typeof featureEn, string>;

export const featureZhHant: FeatureMessages = {
  duplicateService: "複製服務",
  duplicateHint: "複本預設隱藏且不啟用監控。儲存前請檢查連結。",
  linkMode: "開啟連結使用",
  linkModePrimary: "主要網址",
  linkModeLan: "LAN 網址",
  linkModeWan: "WAN 網址",
  linkModeHint: "僅在此瀏覽器登入時生效。沒有備用網址時使用主要網址。",
};

export const featureZhHans: FeatureMessages = {
  duplicateService: "复制服务",
  duplicateHint: "副本默认隐藏且不启用监控。保存前请检查链接。",
  linkMode: "打开链接时使用",
  linkModePrimary: "主要网址",
  linkModeLan: "LAN 网址",
  linkModeWan: "WAN 网址",
  linkModeHint: "仅在此浏览器登录时生效。没有备用网址时使用主要网址。",
};

export const featureJa: FeatureMessages = {
  duplicateService: "サービスを複製",
  duplicateHint:
    "複製は非表示で監視も無効です。保存前にリンクを確認してください。",
  linkMode: "リンクの接続先",
  linkModePrimary: "主要 URL",
  linkModeLan: "LAN URL",
  linkModeWan: "WAN URL",
  linkModeHint:
    "このブラウザーでログイン中のみ有効です。代替 URL がない場合は主要 URL を使います。",
};

export const featureKo: FeatureMessages = {
  duplicateService: "서비스 복제",
  duplicateHint:
    "복제본은 숨김 상태이며 모니터링이 꺼져 있습니다. 저장하기 전에 링크를 확인하세요.",
  linkMode: "링크 열기 방식",
  linkModePrimary: "기본 URL",
  linkModeLan: "LAN URL",
  linkModeWan: "WAN URL",
  linkModeHint:
    "이 브라우저에서 로그인한 동안에만 적용됩니다. 대체 URL이 없으면 기본 URL을 사용합니다.",
};

export const featureEs: FeatureMessages = {
  duplicateService: "Duplicar servicio",
  duplicateHint:
    "La copia está oculta y la monitorización desactivada. Revisa los enlaces antes de guardar.",
  linkMode: "Abrir enlaces con",
  linkModePrimary: "URL principal",
  linkModeLan: "URL LAN",
  linkModeWan: "URL WAN",
  linkModeHint:
    "Solo en este navegador mientras hayas iniciado sesión. Si falta una alternativa se usa la URL principal.",
};

export const featureFr: FeatureMessages = {
  duplicateService: "Dupliquer le service",
  duplicateHint:
    "La copie est masquée et la surveillance désactivée. Vérifiez les liens avant de l’enregistrer.",
  linkMode: "Ouvrir les liens avec",
  linkModePrimary: "URL principale",
  linkModeLan: "URL LAN",
  linkModeWan: "URL WAN",
  linkModeHint:
    "Dans ce navigateur et uniquement après connexion. Sans lien alternatif, l’URL principale est utilisée.",
};

export const featureDe: FeatureMessages = {
  duplicateService: "Dienst duplizieren",
  duplicateHint:
    "Die Kopie ist verborgen und die Überwachung deaktiviert. Prüfe die Links vor dem Speichern.",
  linkMode: "Links öffnen mit",
  linkModePrimary: "Primäre URL",
  linkModeLan: "LAN-URL",
  linkModeWan: "WAN-URL",
  linkModeHint:
    "Nur in diesem Browser während der Anmeldung. Ohne Alternative wird die primäre URL verwendet.",
};

export const featurePtBR: FeatureMessages = {
  duplicateService: "Duplicar serviço",
  duplicateHint:
    "A cópia fica oculta e sem monitoramento. Confira os links antes de salvar.",
  linkMode: "Abrir links usando",
  linkModePrimary: "URL principal",
  linkModeLan: "URL LAN",
  linkModeWan: "URL WAN",
  linkModeHint:
    "Somente neste navegador enquanto conectado. Sem alternativa, a URL principal é usada.",
};

export const featureRu: FeatureMessages = {
  duplicateService: "Дублировать сервис",
  duplicateHint:
    "Копия скрыта, а мониторинг выключен. Проверьте ссылки перед сохранением.",
  linkMode: "Открывать ссылки через",
  linkModePrimary: "Основной URL",
  linkModeLan: "URL локальной сети",
  linkModeWan: "URL внешней сети",
  linkModeHint:
    "Только в этом браузере после входа. Если запасного адреса нет, используется основной URL.",
};

export const featureAr: FeatureMessages = {
  duplicateService: "نسخ الخدمة",
  duplicateHint: "النسخة مخفية والمراقبة متوقفة. راجع الروابط قبل الحفظ.",
  linkMode: "فتح الروابط باستخدام",
  linkModePrimary: "الرابط الأساسي",
  linkModeLan: "رابط الشبكة المحلية",
  linkModeWan: "رابط الشبكة الخارجية",
  linkModeHint:
    "في هذا المتصفح أثناء تسجيل الدخول فقط. يُستخدم الرابط الأساسي عند غياب البديل.",
};

export const featureHi: FeatureMessages = {
  duplicateService: "सेवा की प्रतिलिपि बनाएँ",
  duplicateHint:
    "प्रतिलिपि छिपी होती है और निगरानी बंद रहती है। सहेजने से पहले लिंक जाँचें।",
  linkMode: "लिंक खोलने के लिए",
  linkModePrimary: "मुख्य URL",
  linkModeLan: "LAN URL",
  linkModeWan: "WAN URL",
  linkModeHint:
    "केवल इस ब्राउज़र में साइन इन रहने तक। वैकल्पिक URL न होने पर मुख्य URL खुलेगा।",
};
