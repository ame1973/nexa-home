export const notificationEn = {
  notificationIntro:
    "Send service outages and recoveries to a trusted webhook configured on the server.",
  notificationEnabled: "Webhook configured",
  notificationThresholds:
    "Confirm an outage after {failures} consecutive failures and recovery after {recoveries} consecutive successes.",
  notificationThresholdHint:
    "Set these server-wide values using the environment variables below and restart. Current status and history still show individual checks.",
  notificationDisabled: "Notifications are off",
  notificationConfigure:
    "Set NEXA_NOTIFICATION_WEBHOOK in the server environment and restart. HTTPS is required unless HTTP is explicitly allowed on a trusted network.",
  notificationPrivacy:
    "The receiver gets the name and ID of monitored services, including hidden services. Health URLs and browser credentials are not sent. A token in the webhook URL reaches the receiver and may appear in its access logs.",
  notificationDelivery:
    "Delivery is best-effort: there are no retries, and queued events and status are lost on restart. A successful response does not guarantee downstream delivery.",
  notificationPending: "Pending: {count}",
  notificationDropped: "Dropped because the queue was full: {count}",
  notificationLast: "Last attempt: {time}",
  notificationNone: "No delivery attempted yet.",
  notificationSent: "Receiver returned success",
  notificationFailed: "Delivery failed",
  notificationTest: "Send test notification",
  notificationConfirm:
    "Send a test event to the configured receiver? This does not include service details.",
  notificationQueued: "Test queued; check the delivery status below.",
} as const;

type NotificationMessages = Record<keyof typeof notificationEn, string>;

export const notificationZhHant: NotificationMessages = {
  notificationIntro: "將服務故障與復原事件傳送至伺服器設定的可信 Webhook。",
  notificationEnabled: "已設定 Webhook",
  notificationThresholds:
    "連續失敗 {failures} 次確認故障，連續成功 {recoveries} 次確認復原。",
  notificationThresholdHint:
    "以以下環境變數設定全站門檻並重新啟動。目前狀態與歷史仍顯示每次檢查的結果。",
  notificationDisabled: "通知已關閉",
  notificationConfigure:
    "在伺服器環境中設定 NEXA_NOTIFICATION_WEBHOOK 並重新啟動。除非在可信網路明確允許 HTTP，否則必須使用 HTTPS。",
  notificationPrivacy:
    "接收端會取得受監控服務的名稱與 ID，包括隱藏服務；不會收到健康檢查網址或瀏覽器憑證。Webhook 網址中的權杖會傳給接收端，並可能出現在其存取日誌中。",
  notificationDelivery:
    "通知採盡力傳送，不會重試；佇列與狀態會在重新啟動時清除。接收端成功回應也不保證後續送達。",
  notificationPending: "待傳送：{count}",
  notificationDropped: "因佇列已滿而捨棄：{count}",
  notificationLast: "上次嘗試：{time}",
  notificationNone: "尚未嘗試傳送。",
  notificationSent: "接收端回應成功",
  notificationFailed: "傳送失敗",
  notificationTest: "傳送測試通知",
  notificationConfirm:
    "要傳送測試事件至設定的接收端嗎？測試不包含服務詳細資料。",
  notificationQueued: "測試已加入佇列；請查看下方傳送狀態。",
};

export const notificationZhHans: NotificationMessages = {
  notificationIntro: "将服务故障和恢复事件发送到服务器配置的可信 Webhook。",
  notificationEnabled: "已配置 Webhook",
  notificationThresholds:
    "连续失败 {failures} 次确认故障，连续成功 {recoveries} 次确认恢复。",
  notificationThresholdHint:
    "通过以下环境变量设置全站阈值并重启。当前状态和历史仍显示每次检查的结果。",
  notificationDisabled: "通知已关闭",
  notificationConfigure:
    "在服务器环境中设置 NEXA_NOTIFICATION_WEBHOOK 并重启。除非在可信网络明确允许 HTTP，否则必须使用 HTTPS。",
  notificationPrivacy:
    "接收端会获得受监控服务的名称和 ID，包括隐藏服务；不会收到健康检查地址或浏览器凭据。Webhook 地址中的令牌会传给接收端，且可能出现在其访问日志中。",
  notificationDelivery:
    "通知尽力发送，不会重试；队列和状态会在重启时清除。接收端成功响应也不保证后续送达。",
  notificationPending: "待发送：{count}",
  notificationDropped: "因队列已满而丢弃：{count}",
  notificationLast: "上次尝试：{time}",
  notificationNone: "尚未尝试发送。",
  notificationSent: "接收端响应成功",
  notificationFailed: "发送失败",
  notificationTest: "发送测试通知",
  notificationConfirm: "向配置的接收端发送测试事件吗？测试不包含服务详情。",
  notificationQueued: "测试已加入队列；请查看下方发送状态。",
};

export const notificationJa: NotificationMessages = {
  notificationIntro:
    "サービスの障害と復旧を、サーバーに設定した信頼できる Webhook に送信します。",
  notificationEnabled: "Webhook 設定済み",
  notificationThresholds:
    "{failures} 回連続で失敗すると障害、{recoveries} 回連続で成功すると復旧を確定します。",
  notificationThresholdHint:
    "以下の環境変数で全体のしきい値を設定し、再起動してください。現在の状態と履歴には各チェックの結果を表示します。",
  notificationDisabled: "通知はオフです",
  notificationConfigure:
    "サーバー環境で NEXA_NOTIFICATION_WEBHOOK を設定し、再起動してください。信頼できるネットワークで明示的に HTTP を許可した場合を除き、HTTPS が必要です。",
  notificationPrivacy:
    "受信先には非表示サービスを含む監視対象の名前と ID が送られます。ヘルスチェック URL やブラウザーの認証情報は送られません。Webhook URL のトークンは受信先に送信され、アクセスログに記録される場合があります。",
  notificationDelivery:
    "送信はベストエフォートで、再試行はありません。再起動時にキューと状態は消去されます。受信先の成功応答はその後の配信を保証しません。",
  notificationPending: "送信待ち：{count}",
  notificationDropped: "キュー満杯で破棄：{count}",
  notificationLast: "最終試行：{time}",
  notificationNone: "送信はまだ試行されていません。",
  notificationSent: "受信先が成功を返しました",
  notificationFailed: "送信に失敗しました",
  notificationTest: "テスト通知を送信",
  notificationConfirm:
    "設定済みの受信先にテストイベントを送信しますか？サービスの詳細は含まれません。",
  notificationQueued:
    "テストをキューに追加しました。下の送信状態を確認してください。",
};

export const notificationKo: NotificationMessages = {
  notificationIntro:
    "서비스 장애와 복구를 서버에 설정한 신뢰할 수 있는 Webhook으로 보냅니다.",
  notificationEnabled: "Webhook 설정됨",
  notificationThresholds:
    "연속 {failures}회 실패하면 장애, 연속 {recoveries}회 성공하면 복구로 확정합니다.",
  notificationThresholdHint:
    "아래 환경 변수로 전체 기준을 설정하고 다시 시작하세요. 현재 상태와 기록에는 각 확인 결과가 표시됩니다.",
  notificationDisabled: "알림이 꺼져 있습니다",
  notificationConfigure:
    "서버 환경에 NEXA_NOTIFICATION_WEBHOOK을 설정하고 다시 시작하세요. 신뢰할 수 있는 네트워크에서 HTTP를 명시적으로 허용한 경우가 아니면 HTTPS가 필요합니다.",
  notificationPrivacy:
    "수신자는 숨겨진 서비스를 포함한 모니터링 서비스의 이름과 ID를 받습니다. 상태 확인 URL이나 브라우저 인증 정보는 전송되지 않습니다. Webhook URL의 토큰은 수신자에게 전달되며 접근 로그에 남을 수 있습니다.",
  notificationDelivery:
    "전송은 최선형이며 재시도하지 않습니다. 재시작하면 대기열과 상태가 지워집니다. 수신자의 성공 응답이 이후 전달을 보장하지는 않습니다.",
  notificationPending: "대기 중: {count}",
  notificationDropped: "대기열이 가득 차서 버림: {count}",
  notificationLast: "마지막 시도: {time}",
  notificationNone: "아직 전송을 시도하지 않았습니다.",
  notificationSent: "수신자가 성공 응답을 보냄",
  notificationFailed: "전송 실패",
  notificationTest: "테스트 알림 보내기",
  notificationConfirm:
    "설정된 수신자에게 테스트 이벤트를 보낼까요? 서비스 세부 정보는 포함되지 않습니다.",
  notificationQueued:
    "테스트가 대기열에 추가되었습니다. 아래 전송 상태를 확인하세요.",
};

export const notificationEs: NotificationMessages = {
  notificationIntro:
    "Envía las caídas y recuperaciones de servicios a un webhook de confianza configurado en el servidor.",
  notificationEnabled: "Webhook configurado",
  notificationThresholds:
    "Confirma una caída tras {failures} fallos consecutivos y la recuperación tras {recoveries} aciertos consecutivos.",
  notificationThresholdHint:
    "Configura estos valores globales con las variables de entorno siguientes y reinicia. El estado actual y el historial muestran cada comprobación.",
  notificationDisabled: "Notificaciones desactivadas",
  notificationConfigure:
    "Configura NEXA_NOTIFICATION_WEBHOOK en el entorno del servidor y reinicia. Se requiere HTTPS salvo que HTTP se permita explícitamente en una red de confianza.",
  notificationPrivacy:
    "El receptor recibe el nombre y el ID de los servicios supervisados, incluidos los ocultos. No se envían las URL de comprobación ni las credenciales del navegador. Un token en la URL del webhook llega al receptor y puede aparecer en sus registros de acceso.",
  notificationDelivery:
    "La entrega es de mejor esfuerzo, sin reintentos; la cola y el estado se pierden al reiniciar. Una respuesta correcta no garantiza la entrega posterior.",
  notificationPending: "Pendientes: {count}",
  notificationDropped: "Descartadas por cola llena: {count}",
  notificationLast: "Último intento: {time}",
  notificationNone: "Aún no se ha intentado enviar.",
  notificationSent: "El receptor respondió correctamente",
  notificationFailed: "Error de entrega",
  notificationTest: "Enviar notificación de prueba",
  notificationConfirm:
    "¿Enviar un evento de prueba al receptor configurado? No incluye detalles de servicios.",
  notificationQueued: "Prueba en cola; consulta el estado de entrega abajo.",
};

export const notificationFr: NotificationMessages = {
  notificationIntro:
    "Envoyez les pannes et rétablissements des services à un webhook de confiance configuré sur le serveur.",
  notificationEnabled: "Webhook configuré",
  notificationThresholds:
    "Confirmer une panne après {failures} échecs consécutifs et un rétablissement après {recoveries} réussites consécutives.",
  notificationThresholdHint:
    "Définissez ces valeurs globales avec les variables d’environnement ci-dessous et redémarrez. L’état et l’historique affichent chaque contrôle.",
  notificationDisabled: "Notifications désactivées",
  notificationConfigure:
    "Définissez NEXA_NOTIFICATION_WEBHOOK dans l’environnement du serveur et redémarrez. HTTPS est requis, sauf autorisation explicite de HTTP sur un réseau de confiance.",
  notificationPrivacy:
    "Le destinataire reçoit le nom et l’ID des services surveillés, y compris masqués. Les URL de santé et les identifiants du navigateur ne sont pas envoyés. Un jeton dans l’URL du webhook est transmis au destinataire et peut figurer dans ses journaux d’accès.",
  notificationDelivery:
    "L’envoi est sans garantie et sans nouvelle tentative ; la file et l’état sont perdus au redémarrage. Une réponse réussie ne garantit pas la distribution ultérieure.",
  notificationPending: "En attente : {count}",
  notificationDropped: "Abandonnées faute de place : {count}",
  notificationLast: "Dernière tentative : {time}",
  notificationNone: "Aucun envoi tenté.",
  notificationSent: "Réponse positive du destinataire",
  notificationFailed: "Échec de l’envoi",
  notificationTest: "Envoyer une notification de test",
  notificationConfirm:
    "Envoyer un événement de test au destinataire configuré ? Il ne contient aucun détail de service.",
  notificationQueued: "Test ajouté à la file ; consultez l’état ci-dessous.",
};

export const notificationDe: NotificationMessages = {
  notificationIntro:
    "Sende Ausfälle und Wiederherstellungen an einen vertrauenswürdigen, auf dem Server konfigurierten Webhook.",
  notificationEnabled: "Webhook konfiguriert",
  notificationThresholds:
    "Ein Ausfall wird nach {failures} aufeinanderfolgenden Fehlschlägen und die Wiederherstellung nach {recoveries} Erfolgen bestätigt.",
  notificationThresholdHint:
    "Setze diese globalen Werte mit den folgenden Umgebungsvariablen und starte neu. Aktueller Zustand und Verlauf zeigen weiterhin jede Prüfung.",
  notificationDisabled: "Benachrichtigungen sind aus",
  notificationConfigure:
    "Setze NEXA_NOTIFICATION_WEBHOOK in der Serverumgebung und starte neu. HTTPS ist erforderlich, außer HTTP wurde in einem vertrauenswürdigen Netz ausdrücklich erlaubt.",
  notificationPrivacy:
    "Der Empfänger erhält Namen und ID überwachter Dienste, auch versteckter Dienste. Prüf-URLs und Browser-Zugangsdaten werden nicht gesendet. Ein Token in der Webhook-URL gelangt zum Empfänger und kann in dessen Zugriffsprotokollen stehen.",
  notificationDelivery:
    "Die Zustellung erfolgt ohne Garantie und Wiederholung; Warteschlange und Status gehen beim Neustart verloren. Eine erfolgreiche Antwort garantiert keine weitere Zustellung.",
  notificationPending: "Ausstehend: {count}",
  notificationDropped: "Wegen voller Warteschlange verworfen: {count}",
  notificationLast: "Letzter Versuch: {time}",
  notificationNone: "Noch kein Zustellversuch.",
  notificationSent: "Empfänger meldet Erfolg",
  notificationFailed: "Zustellung fehlgeschlagen",
  notificationTest: "Testbenachrichtigung senden",
  notificationConfirm:
    "Ein Testereignis an den konfigurierten Empfänger senden? Es enthält keine Dienstdetails.",
  notificationQueued: "Test eingereiht; prüfe den Zustellstatus unten.",
};

export const notificationPtBR: NotificationMessages = {
  notificationIntro:
    "Envie falhas e recuperações dos serviços a um webhook confiável configurado no servidor.",
  notificationEnabled: "Webhook configurado",
  notificationThresholds:
    "Confirme uma falha após {failures} erros consecutivos e a recuperação após {recoveries} sucessos consecutivos.",
  notificationThresholdHint:
    "Defina esses valores globais com as variáveis de ambiente abaixo e reinicie. O estado atual e o histórico continuam exibindo cada verificação.",
  notificationDisabled: "Notificações desativadas",
  notificationConfigure:
    "Defina NEXA_NOTIFICATION_WEBHOOK no ambiente do servidor e reinicie. HTTPS é obrigatório, a menos que HTTP seja explicitamente permitido em uma rede confiável.",
  notificationPrivacy:
    "O destinatário recebe o nome e o ID dos serviços monitorados, inclusive os ocultos. URLs de verificação e credenciais do navegador não são enviados. Um token na URL do webhook chega ao destinatário e pode aparecer nos registros de acesso.",
  notificationDelivery:
    "A entrega é de melhor esforço, sem novas tentativas; a fila e o estado são perdidos ao reiniciar. Uma resposta bem-sucedida não garante a entrega posterior.",
  notificationPending: "Pendentes: {count}",
  notificationDropped: "Descartadas por fila cheia: {count}",
  notificationLast: "Última tentativa: {time}",
  notificationNone: "Nenhuma tentativa de envio ainda.",
  notificationSent: "O destinatário respondeu com sucesso",
  notificationFailed: "Falha na entrega",
  notificationTest: "Enviar notificação de teste",
  notificationConfirm:
    "Enviar um evento de teste ao destinatário configurado? Ele não inclui detalhes de serviços.",
  notificationQueued: "Teste na fila; confira o estado da entrega abaixo.",
};

export const notificationRu: NotificationMessages = {
  notificationIntro:
    "Отправляйте сообщения о сбоях и восстановлении служб на доверенный webhook, настроенный на сервере.",
  notificationEnabled: "Webhook настроен",
  notificationThresholds:
    "Сбой подтверждается после {failures} последовательных ошибок, восстановление — после {recoveries} успешных проверок подряд.",
  notificationThresholdHint:
    "Задайте общие значения через указанные ниже переменные окружения и перезапустите сервер. Текущее состояние и история показывают каждую проверку.",
  notificationDisabled: "Уведомления отключены",
  notificationConfigure:
    "Задайте NEXA_NOTIFICATION_WEBHOOK в окружении сервера и перезапустите его. Требуется HTTPS, если HTTP явно не разрешён в доверенной сети.",
  notificationPrivacy:
    "Получатель узнает имена и ID отслеживаемых служб, включая скрытые. URL проверок и учётные данные браузера не отправляются. Токен в URL webhook передаётся получателю и может попасть в журналы доступа.",
  notificationDelivery:
    "Доставка не гарантируется и не повторяется; очередь и состояние теряются при перезапуске. Успешный ответ не гарантирует дальнейшую доставку.",
  notificationPending: "Ожидают: {count}",
  notificationDropped: "Отброшено из-за заполненной очереди: {count}",
  notificationLast: "Последняя попытка: {time}",
  notificationNone: "Попыток отправки ещё не было.",
  notificationSent: "Получен успешный ответ",
  notificationFailed: "Ошибка доставки",
  notificationTest: "Отправить тестовое уведомление",
  notificationConfirm:
    "Отправить тестовое событие настроенному получателю? Оно не содержит сведений о службах.",
  notificationQueued:
    "Тест поставлен в очередь; проверьте состояние доставки ниже.",
};

export const notificationAr: NotificationMessages = {
  notificationIntro:
    "أرسل أحداث تعطل الخدمات وتعافيها إلى Webhook موثوق مُعدّ على الخادم.",
  notificationEnabled: "تم إعداد Webhook",
  notificationThresholds:
    "يُؤكَّد التعطل بعد {failures} حالات فشل متتالية، والتعافي بعد {recoveries} حالات نجاح متتالية.",
  notificationThresholdHint:
    "اضبط هذه القيم العامة بمتغيرات البيئة أدناه وأعد التشغيل. تظل الحالة الحالية والسجل يعرضان كل فحص.",
  notificationDisabled: "الإشعارات متوقفة",
  notificationConfigure:
    "اضبط ⁦NEXA_NOTIFICATION_WEBHOOK⁩ في بيئة الخادم وأعد تشغيله. يلزم ⁦HTTPS⁩ ما لم يُسمح بـ ⁦HTTP⁩ صراحةً على شبكة موثوقة.",
  notificationPrivacy:
    "يتلقى المستلم اسم الخدمات المراقبة ومعرّفها، بما فيها المخفية. لا تُرسل عناوين فحص الحالة أو بيانات اعتماد المتصفح. يصل الرمز الموجود في عنوان Webhook إلى المستلم وقد يظهر في سجلات الوصول لديه.",
  notificationDelivery:
    "الإرسال غير مضمون ولا يُعاد تلقائياً؛ تُفقد قائمة الانتظار والحالة عند إعادة التشغيل. استجابة النجاح لا تضمن التسليم اللاحق.",
  notificationPending: "قيد الانتظار: {count}",
  notificationDropped: "المستبعدة لامتلاء القائمة: {count}",
  notificationLast: "آخر محاولة: {time}",
  notificationNone: "لم تُجرَ أي محاولة إرسال بعد.",
  notificationSent: "أعاد المستلم استجابة نجاح",
  notificationFailed: "فشل الإرسال",
  notificationTest: "إرسال إشعار تجريبي",
  notificationConfirm:
    "هل تريد إرسال حدث تجريبي إلى المستلم المُعدّ؟ لا يتضمن تفاصيل الخدمات.",
  notificationQueued:
    "أُضيف الاختبار إلى القائمة؛ تحقّق من حالة الإرسال أدناه.",
};

export const notificationHi: NotificationMessages = {
  notificationIntro:
    "सेवा की विफलता और बहाली की सूचना सर्वर पर कॉन्फ़िगर किए गए विश्वसनीय Webhook को भेजें।",
  notificationEnabled: "Webhook कॉन्फ़िगर है",
  notificationThresholds:
    "लगातार {failures} विफलताओं पर खराबी और लगातार {recoveries} सफलताओं पर बहाली की पुष्टि करें।",
  notificationThresholdHint:
    "नीचे दिए परिवेश चर से पूरे सर्वर की सीमा तय करें और पुनः आरंभ करें। वर्तमान स्थिति और इतिहास में हर जाँच दिखती है।",
  notificationDisabled: "सूचनाएँ बंद हैं",
  notificationConfigure:
    "सर्वर परिवेश में NEXA_NOTIFICATION_WEBHOOK सेट करें और पुनः आरंभ करें। विश्वसनीय नेटवर्क पर HTTP को स्पष्ट अनुमति न हो तो HTTPS आवश्यक है।",
  notificationPrivacy:
    "प्राप्तकर्ता को छिपी सेवाओं सहित निगरानी वाली सेवाओं का नाम और ID मिलता है। स्वास्थ्य जाँच URL या ब्राउज़र क्रेडेंशियल नहीं भेजे जाते। Webhook URL में मौजूद टोकन प्राप्तकर्ता तक पहुँचता है और उसके एक्सेस लॉग में दिख सकता है।",
  notificationDelivery:
    "डिलीवरी का सर्वोत्तम प्रयास किया जाता है, दोबारा प्रयास नहीं होता; पुनः आरंभ पर कतार और स्थिति मिट जाती है। सफल जवाब आगे की डिलीवरी की गारंटी नहीं है।",
  notificationPending: "प्रतीक्षा में: {count}",
  notificationDropped: "कतार भरने पर छोड़ी गईं: {count}",
  notificationLast: "पिछला प्रयास: {time}",
  notificationNone: "अभी तक भेजने का प्रयास नहीं हुआ।",
  notificationSent: "प्राप्तकर्ता ने सफल जवाब दिया",
  notificationFailed: "डिलीवरी विफल",
  notificationTest: "परीक्षण सूचना भेजें",
  notificationConfirm:
    "कॉन्फ़िगर प्राप्तकर्ता को परीक्षण घटना भेजें? इसमें सेवा का विवरण शामिल नहीं होगा।",
  notificationQueued: "परीक्षण कतार में है; नीचे डिलीवरी स्थिति देखें।",
};
