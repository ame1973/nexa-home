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
  maintenanceTitle: "Pause notifications",
  maintenanceDescription:
    "Checks continue and show the actual status. After the pause ends, a fresh check uses the configured confirmation thresholds.",
  maintenanceActive: "Notifications paused until {time}.",
  maintenanceDuration: "Pause duration",
  maintenanceOneHour: "1 hour",
  maintenanceFourHours: "4 hours",
  maintenanceOneDay: "24 hours",
  maintenanceCustom: "Choose a time",
  maintenanceUntil: "End time",
  maintenanceInvalid: "Choose a future time within 30 days.",
  maintenanceStart: "Pause notifications",
  maintenanceStop: "End pause",
  maintenanceSaved: "Notifications paused.",
  maintenanceEnded: "Pause ended; checking the service.",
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
  maintenanceTitle: "暫停通知",
  maintenanceDescription:
    "健康檢查仍會進行並顯示實際狀態。暫停結束後，系統會重新檢查並依確認門檻處理通知。",
  maintenanceActive: "通知暫停至 {time}。",
  maintenanceDuration: "暫停時間",
  maintenanceOneHour: "1 小時",
  maintenanceFourHours: "4 小時",
  maintenanceOneDay: "24 小時",
  maintenanceCustom: "指定時間",
  maintenanceUntil: "結束時間",
  maintenanceInvalid: "請選擇未來 30 天內的時間。",
  maintenanceStart: "暫停通知",
  maintenanceStop: "結束暫停",
  maintenanceSaved: "已暫停通知。",
  maintenanceEnded: "已結束暫停，正在重新檢查服務。",
};

export const featureZhHans: FeatureMessages = {
  duplicateService: "复制服务",
  duplicateHint: "副本默认隐藏且不启用监控。保存前请检查链接。",
  linkMode: "打开链接时使用",
  linkModePrimary: "主要网址",
  linkModeLan: "LAN 网址",
  linkModeWan: "WAN 网址",
  linkModeHint: "仅在此浏览器登录时生效。没有备用网址时使用主要网址。",
  maintenanceTitle: "暂停通知",
  maintenanceDescription:
    "健康检查仍会进行并显示实际状态。暂停结束后，系统会重新检查并按确认阈值处理通知。",
  maintenanceActive: "通知暂停至 {time}。",
  maintenanceDuration: "暂停时间",
  maintenanceOneHour: "1 小时",
  maintenanceFourHours: "4 小时",
  maintenanceOneDay: "24 小时",
  maintenanceCustom: "指定时间",
  maintenanceUntil: "结束时间",
  maintenanceInvalid: "请选择未来 30 天内的时间。",
  maintenanceStart: "暂停通知",
  maintenanceStop: "结束暂停",
  maintenanceSaved: "通知已暂停。",
  maintenanceEnded: "暂停已结束，正在重新检查服务。",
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
  maintenanceTitle: "通知を一時停止",
  maintenanceDescription:
    "監視は継続し、実際の状態を表示します。停止終了後に再確認し、設定された確認回数に従って通知します。",
  maintenanceActive: "通知を {time} まで停止中。",
  maintenanceDuration: "停止期間",
  maintenanceOneHour: "1 時間",
  maintenanceFourHours: "4 時間",
  maintenanceOneDay: "24 時間",
  maintenanceCustom: "日時を指定",
  maintenanceUntil: "終了日時",
  maintenanceInvalid: "今から 30 日以内の日時を選択してください。",
  maintenanceStart: "通知を一時停止",
  maintenanceStop: "停止を終了",
  maintenanceSaved: "通知を一時停止しました。",
  maintenanceEnded: "停止を終了し、サービスを再確認しています。",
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
  maintenanceTitle: "알림 일시 중지",
  maintenanceDescription:
    "검사는 계속되고 실제 상태가 표시됩니다. 중지 종료 후 다시 검사하고 설정된 확인 횟수에 따라 알립니다.",
  maintenanceActive: "{time}까지 알림이 중지됩니다.",
  maintenanceDuration: "중지 기간",
  maintenanceOneHour: "1 시간",
  maintenanceFourHours: "4 시간",
  maintenanceOneDay: "24 시간",
  maintenanceCustom: "시간 지정",
  maintenanceUntil: "종료 시간",
  maintenanceInvalid: "앞으로 30 일 이내의 시간을 선택하세요.",
  maintenanceStart: "알림 일시 중지",
  maintenanceStop: "중지 종료",
  maintenanceSaved: "알림이 일시 중지되었습니다.",
  maintenanceEnded: "중지가 종료되어 서비스를 다시 검사합니다.",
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
  maintenanceTitle: "Pausar notificaciones",
  maintenanceDescription:
    "Las comprobaciones continúan y muestran el estado real. Al terminar la pausa, una nueva comprobación aplica los umbrales configurados.",
  maintenanceActive: "Notificaciones pausadas hasta {time}.",
  maintenanceDuration: "Duración de la pausa",
  maintenanceOneHour: "1 hora",
  maintenanceFourHours: "4 horas",
  maintenanceOneDay: "24 horas",
  maintenanceCustom: "Elegir fecha y hora",
  maintenanceUntil: "Hora de finalización",
  maintenanceInvalid: "Elige una hora futura dentro de los próximos 30 días.",
  maintenanceStart: "Pausar notificaciones",
  maintenanceStop: "Finalizar pausa",
  maintenanceSaved: "Notificaciones pausadas.",
  maintenanceEnded: "Pausa finalizada; comprobando el servicio.",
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
  maintenanceTitle: "Suspendre les notifications",
  maintenanceDescription:
    "Les vérifications continuent et affichent l’état réel. À la fin, une nouvelle vérification applique les seuils configurés.",
  maintenanceActive: "Notifications suspendues jusqu’à {time}.",
  maintenanceDuration: "Durée de suspension",
  maintenanceOneHour: "1 heure",
  maintenanceFourHours: "4 heures",
  maintenanceOneDay: "24 heures",
  maintenanceCustom: "Choisir une date",
  maintenanceUntil: "Heure de fin",
  maintenanceInvalid: "Choisissez une date future dans les 30 prochains jours.",
  maintenanceStart: "Suspendre les notifications",
  maintenanceStop: "Terminer la suspension",
  maintenanceSaved: "Notifications suspendues.",
  maintenanceEnded: "Suspension terminée ; vérification du service.",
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
  maintenanceTitle: "Benachrichtigungen pausieren",
  maintenanceDescription:
    "Prüfungen laufen weiter und zeigen den tatsächlichen Status. Nach der Pause gilt bei einer neuen Prüfung der konfigurierte Bestätigungsschwellenwert.",
  maintenanceActive: "Benachrichtigungen pausiert bis {time}.",
  maintenanceDuration: "Pausendauer",
  maintenanceOneHour: "1 Stunde",
  maintenanceFourHours: "4 Stunden",
  maintenanceOneDay: "24 Stunden",
  maintenanceCustom: "Zeit auswählen",
  maintenanceUntil: "Endzeit",
  maintenanceInvalid: "Wähle eine zukünftige Zeit innerhalb von 30 Tagen.",
  maintenanceStart: "Benachrichtigungen pausieren",
  maintenanceStop: "Pause beenden",
  maintenanceSaved: "Benachrichtigungen pausiert.",
  maintenanceEnded: "Pause beendet; Dienst wird erneut geprüft.",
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
  maintenanceTitle: "Pausar notificações",
  maintenanceDescription:
    "As verificações continuam e mostram o estado real. Após a pausa, uma nova verificação usa os limites de confirmação configurados.",
  maintenanceActive: "Notificações pausadas até {time}.",
  maintenanceDuration: "Duração da pausa",
  maintenanceOneHour: "1 hora",
  maintenanceFourHours: "4 horas",
  maintenanceOneDay: "24 horas",
  maintenanceCustom: "Escolher horário",
  maintenanceUntil: "Horário de término",
  maintenanceInvalid: "Escolha um horário futuro dentro de 30 dias.",
  maintenanceStart: "Pausar notificações",
  maintenanceStop: "Encerrar pausa",
  maintenanceSaved: "Notificações pausadas.",
  maintenanceEnded: "Pausa encerrada; verificando o serviço.",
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
  maintenanceTitle: "Приостановить уведомления",
  maintenanceDescription:
    "Проверки продолжаются и показывают фактический статус. После паузы новая проверка учитывает заданные пороги подтверждения.",
  maintenanceActive: "Уведомления приостановлены до {time}.",
  maintenanceDuration: "Длительность паузы",
  maintenanceOneHour: "1 час",
  maintenanceFourHours: "4 часа",
  maintenanceOneDay: "24 часа",
  maintenanceCustom: "Выбрать время",
  maintenanceUntil: "Время окончания",
  maintenanceInvalid: "Выберите будущее время в пределах 30 дней.",
  maintenanceStart: "Приостановить уведомления",
  maintenanceStop: "Завершить паузу",
  maintenanceSaved: "Уведомления приостановлены.",
  maintenanceEnded: "Пауза завершена; сервис проверяется заново.",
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
  maintenanceTitle: "إيقاف الإشعارات مؤقتًا",
  maintenanceDescription:
    "تستمر الفحوص وتعرض الحالة الفعلية. بعد انتهاء الإيقاف، يستخدم فحص جديد حدود التأكيد المضبوطة.",
  maintenanceActive: "الإشعارات متوقفة حتى {time}.",
  maintenanceDuration: "مدة الإيقاف",
  maintenanceOneHour: "1 ساعة",
  maintenanceFourHours: "4 ساعات",
  maintenanceOneDay: "24 ساعة",
  maintenanceCustom: "اختيار وقت",
  maintenanceUntil: "وقت الانتهاء",
  maintenanceInvalid: "اختر وقتًا مستقبليًا خلال 30 يومًا.",
  maintenanceStart: "إيقاف الإشعارات مؤقتًا",
  maintenanceStop: "إنهاء الإيقاف",
  maintenanceSaved: "تم إيقاف الإشعارات مؤقتًا.",
  maintenanceEnded: "انتهى الإيقاف؛ جارٍ إعادة فحص الخدمة.",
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
  maintenanceTitle: "सूचनाएँ रोकें",
  maintenanceDescription:
    "जाँच जारी रहती है और वास्तविक स्थिति दिखती है। रोक समाप्त होने पर नई जाँच तय पुष्टिकरण सीमाओं का उपयोग करती है।",
  maintenanceActive: "सूचनाएँ {time} तक रुकी हैं।",
  maintenanceDuration: "रोक की अवधि",
  maintenanceOneHour: "1 घंटा",
  maintenanceFourHours: "4 घंटे",
  maintenanceOneDay: "24 घंटे",
  maintenanceCustom: "समय चुनें",
  maintenanceUntil: "समाप्ति का समय",
  maintenanceInvalid: "अगले 30 दिनों के भीतर का समय चुनें।",
  maintenanceStart: "सूचनाएँ रोकें",
  maintenanceStop: "रोक समाप्त करें",
  maintenanceSaved: "सूचनाएँ रोक दी गईं।",
  maintenanceEnded: "रोक समाप्त हुई; सेवा फिर जाँची जा रही है।",
};
