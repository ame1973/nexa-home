export const healthEn = {
  healthTitle: "Health check",
  healthOverview: "Health overview",
  healthNotificationState: "Confirmed notification state: {state}",
  healthNotificationHint:
    "This is not confirmation that a notification was delivered.",
  healthOverviewIntro:
    "Latest health status for every service, including hidden services.",
  healthFilter: "Filter by status",
  healthAllStatuses: "All statuses",
  healthOverviewHistoryHint:
    "The newest 100 events across services. Monitoring gaps are unknown, not measured uptime.",
  healthEnable: "Monitor this service",
  healthDescription:
    "When enabled, Nexa Home sends an HTTP GET to this address. Only 2xx responses are available; redirects are not followed.",
  healthUrl: "Health check URL",
  healthUrlHint:
    "Use a trusted address reachable by the server. This URL is private and included in backups.",
  healthInterval: "Check interval (seconds)",
  healthIntervalHint: "30–86400 seconds. Heavy workloads may delay checks.",
  invalidHealthUrl:
    "Enter a valid HTTP(S) URL without credentials or fragments.",
  invalidHealthInterval: "Enter a whole number from 30 to 86400.",
  healthUp: "Available",
  healthDown: "Unavailable",
  healthUnknown: "Status unknown",
  healthLastChecked: "Last checked: {time}",
  healthSavedStatus: "Saved health check status",
  healthSavedHint: "This status reflects saved settings, not unsaved changes.",
  healthDisabled: "Monitoring disabled",
  healthReasonHttp: "Unexpected HTTP response",
  healthReasonTimeout: "Request timed out",
  healthReasonDNS: "DNS lookup failed",
  healthReasonTLS: "TLS certificate verification failed",
  healthReasonNetwork: "Network request failed",
  healthHistory: "Recent health events",
  healthHistoryHint:
    "Only recent changes are shown. Gaps in monitoring are unknown; this is not an uptime calculation.",
  healthHistoryEmpty: "No recent health events.",
  healthHistoryStarted: "Monitoring started or restarted",
  restoreAccessTransition:
    "At validation: {current}; after restore: {restored}.",
  restoreHealthTargets: "Health check targets ({count})",
  healthRestoreWarning:
    "Restored health checks will contact their configured addresses. Restore only trusted backups.",
} as const;

type HealthMessages = Record<keyof typeof healthEn, string>;

export const healthZhHant: HealthMessages = {
  healthTitle: "健康檢查",
  healthOverview: "健康總覽",
  healthNotificationState: "已確認的通知狀態：{state}",
  healthNotificationHint: "此狀態不代表通知已送達。",
  healthOverviewIntro: "檢視所有服務的最新健康狀態，包括隱藏服務。",
  healthFilter: "依狀態篩選",
  healthAllStatuses: "所有狀態",
  healthOverviewHistoryHint:
    "顯示所有服務最新的 100 筆事件。未監控的期間為未知，不是已測量的 uptime。",
  healthEnable: "監控此服務",
  healthDescription:
    "啟用後，Nexa Home 會對指定網址傳送 HTTP GET；只有 2xx 回應視為可用，不會跟隨重新導向。",
  healthUrl: "健康檢查網址",
  healthUrlHint:
    "請使用伺服器可連線的可信任網址。此網址不會公開，但會包含在備份中。",
  healthInterval: "檢查間隔（秒）",
  healthIntervalHint: "30–86400 秒；監控項目繁忙時，檢查可能延後。",
  invalidHealthUrl: "請輸入不含憑證或片段的有效 HTTP(S) 網址。",
  invalidHealthInterval: "請輸入 30 至 86400 的整數。",
  healthUp: "可用",
  healthDown: "無法使用",
  healthUnknown: "狀態未知",
  healthLastChecked: "上次檢查：{time}",
  healthSavedStatus: "已儲存的健康檢查狀態",
  healthSavedHint: "此狀態反映已儲存的設定，不包含尚未儲存的變更。",
  healthDisabled: "已停用監控",
  healthReasonHttp: "HTTP 回應不符合預期",
  healthReasonTimeout: "請求逾時",
  healthReasonDNS: "DNS 查詢失敗",
  healthReasonTLS: "TLS 憑證驗證失敗",
  healthReasonNetwork: "網路請求失敗",
  healthHistory: "近期健康事件",
  healthHistoryHint:
    "只顯示近期狀態變化。未監控的期間為未知，這不是 uptime 計算。",
  healthHistoryEmpty: "沒有近期健康事件。",
  healthHistoryStarted: "監控已啟動或重新啟動",
  restoreAccessTransition: "驗證時：{current}；還原後：{restored}。",
  restoreHealthTargets: "健康檢查目標（{count}）",
  healthRestoreWarning:
    "還原後，健康檢查會連線至設定的網址。請只還原可信任的備份。",
};

export const healthZhHans: HealthMessages = {
  healthTitle: "健康检查",
  healthOverview: "健康总览",
  healthNotificationState: "已确认的通知状态：{state}",
  healthNotificationHint: "此状态不代表通知已送达。",
  healthOverviewIntro: "查看所有服务的最新健康状态，包括隐藏服务。",
  healthFilter: "按状态筛选",
  healthAllStatuses: "所有状态",
  healthOverviewHistoryHint:
    "显示所有服务最新的 100 条事件。未监控的时段为未知，不是已测量的运行时间。",
  healthEnable: "监控此服务",
  healthDescription:
    "启用后，Nexa Home 会向指定地址发送 HTTP GET；只有 2xx 响应视为可用，不会跟随重定向。",
  healthUrl: "健康检查地址",
  healthUrlHint:
    "请使用服务器可以访问的可信地址。此地址不会公开，但会包含在备份中。",
  healthInterval: "检查间隔（秒）",
  healthIntervalHint: "30–86400 秒；监控任务较多时，检查可能延迟。",
  invalidHealthUrl: "请输入不含凭据或片段的有效 HTTP(S) 地址。",
  invalidHealthInterval: "请输入 30 至 86400 的整数。",
  healthUp: "可用",
  healthDown: "不可用",
  healthUnknown: "状态未知",
  healthLastChecked: "上次检查：{time}",
  healthSavedStatus: "已保存的健康检查状态",
  healthSavedHint: "此状态反映已保存的设置，不包含尚未保存的更改。",
  healthDisabled: "已停用监控",
  healthReasonHttp: "HTTP 响应不符合预期",
  healthReasonTimeout: "请求超时",
  healthReasonDNS: "DNS 查询失败",
  healthReasonTLS: "TLS 证书验证失败",
  healthReasonNetwork: "网络请求失败",
  healthHistory: "近期健康事件",
  healthHistoryHint:
    "仅显示近期状态变化。未监控的时段为未知，这不是运行时间计算。",
  healthHistoryEmpty: "没有近期健康事件。",
  healthHistoryStarted: "监控已启动或重新启动",
  restoreAccessTransition: "验证时：{current}；恢复后：{restored}。",
  restoreHealthTargets: "健康检查目标（{count}）",
  healthRestoreWarning:
    "恢复后，健康检查会连接到配置的地址。请只恢复可信的备份。",
};

export const healthJa: HealthMessages = {
  healthTitle: "ヘルスチェック",
  healthOverview: "状態の概要",
  healthNotificationState: "確定した通知状態：{state}",
  healthNotificationHint: "この状態は通知が配信されたことを意味しません。",
  healthOverviewIntro:
    "非表示のサービスを含む、すべてのサービスの最新状態を確認できます。",
  healthFilter: "状態で絞り込み",
  healthAllStatuses: "すべての状態",
  healthOverviewHistoryHint:
    "全サービスの最新 100 件を表示します。監視していない期間は不明であり、稼働時間には含まれません。",
  healthEnable: "このサービスを監視",
  healthDescription:
    "有効にすると、Nexa Home は指定先に HTTP GET を送信します。2xx 応答のみを稼働中とし、リダイレクトは追跡しません。",
  healthUrl: "ヘルスチェック URL",
  healthUrlHint:
    "サーバーから到達できる信頼済みのアドレスを指定してください。この URL は非公開ですが、バックアップに含まれます。",
  healthInterval: "チェック間隔（秒）",
  healthIntervalHint:
    "30–86400 秒。監視対象が多い場合、チェックが遅れることがあります。",
  invalidHealthUrl:
    "認証情報とフラグメントを含まない有効な HTTP(S) URL を入力してください。",
  invalidHealthInterval: "30 から 86400 までの整数を入力してください。",
  healthUp: "稼働中",
  healthDown: "利用不可",
  healthUnknown: "状態不明",
  healthLastChecked: "最終確認：{time}",
  healthSavedStatus: "保存済みヘルスチェックの状態",
  healthSavedHint:
    "この状態は保存済みの設定を反映し、未保存の変更は含みません。",
  healthDisabled: "監視は無効です",
  healthReasonHttp: "予期しない HTTP 応答",
  healthReasonTimeout: "リクエストがタイムアウトしました",
  healthReasonDNS: "DNS の名前解決に失敗しました",
  healthReasonTLS: "TLS 証明書の検証に失敗しました",
  healthReasonNetwork: "ネットワークリクエストに失敗しました",
  healthHistory: "最近の状態イベント",
  healthHistoryHint:
    "最近の状態変化のみを表示します。監視されていない期間は不明で、稼働率の計算ではありません。",
  healthHistoryEmpty: "最近の状態イベントはありません。",
  healthHistoryStarted: "監視を開始または再開しました",
  restoreAccessTransition: "検証時：{current}。復元後：{restored}。",
  restoreHealthTargets: "ヘルスチェックの対象（{count}）",
  healthRestoreWarning:
    "復元されたヘルスチェックは設定先に接続します。信頼できるバックアップのみを復元してください。",
};

export const healthKo: HealthMessages = {
  healthTitle: "상태 확인",
  healthOverview: "상태 개요",
  healthNotificationState: "확정된 알림 상태: {state}",
  healthNotificationHint: "이 상태가 알림 전달을 보장하지는 않습니다.",
  healthOverviewIntro:
    "숨겨진 서비스를 포함하여 모든 서비스의 최신 상태를 확인합니다.",
  healthFilter: "상태별 필터",
  healthAllStatuses: "모든 상태",
  healthOverviewHistoryHint:
    "전체 서비스의 최신 이벤트 100개를 표시합니다. 모니터링하지 않은 기간은 알 수 없으며 가동 시간이 아닙니다.",
  healthEnable: "이 서비스 모니터링",
  healthDescription:
    "활성화하면 Nexa Home이 지정한 주소로 HTTP GET을 보냅니다. 2xx 응답만 사용 가능으로 표시하며 리디렉션은 따르지 않습니다.",
  healthUrl: "상태 확인 URL",
  healthUrlHint:
    "서버에서 연결할 수 있는 신뢰할 만한 주소를 사용하세요. 이 URL은 공개되지 않지만 백업에는 포함됩니다.",
  healthInterval: "확인 간격(초)",
  healthIntervalHint:
    "30–86400초. 모니터링 작업이 많으면 확인이 지연될 수 있습니다.",
  invalidHealthUrl:
    "인증 정보나 프래그먼트가 없는 유효한 HTTP(S) URL을 입력하세요.",
  invalidHealthInterval: "30부터 86400까지의 정수를 입력하세요.",
  healthUp: "사용 가능",
  healthDown: "사용 불가",
  healthUnknown: "상태 알 수 없음",
  healthLastChecked: "마지막 확인: {time}",
  healthSavedStatus: "저장된 상태 확인 결과",
  healthSavedHint:
    "이 상태는 저장된 설정을 반영하며 저장하지 않은 변경 사항은 포함하지 않습니다.",
  healthDisabled: "모니터링이 비활성화됨",
  healthReasonHttp: "예상하지 못한 HTTP 응답",
  healthReasonTimeout: "요청 시간이 초과됨",
  healthReasonDNS: "DNS 조회 실패",
  healthReasonTLS: "TLS 인증서 검증 실패",
  healthReasonNetwork: "네트워크 요청 실패",
  healthHistory: "최근 상태 이벤트",
  healthHistoryHint:
    "최근 상태 변화만 표시합니다. 모니터링하지 않은 기간은 알 수 없으며 가동률 계산이 아닙니다.",
  healthHistoryEmpty: "최근 상태 이벤트가 없습니다.",
  healthHistoryStarted: "모니터링 시작 또는 재시작",
  restoreAccessTransition: "검증 시: {current}. 복원 후: {restored}.",
  restoreHealthTargets: "상태 확인 대상 ({count})",
  healthRestoreWarning:
    "복원된 상태 확인은 설정된 주소에 연결합니다. 신뢰할 수 있는 백업만 복원하세요.",
};

export const healthEs: HealthMessages = {
  healthTitle: "Comprobación de estado",
  healthOverview: "Resumen de estado",
  healthNotificationState: "Estado de notificación confirmado: {state}",
  healthNotificationHint:
    "Este estado no confirma la entrega de una notificación.",
  healthOverviewIntro:
    "Estado más reciente de todos los servicios, incluidos los ocultos.",
  healthFilter: "Filtrar por estado",
  healthAllStatuses: "Todos los estados",
  healthOverviewHistoryHint:
    "Los 100 eventos más recientes de todos los servicios. Los períodos sin supervisión son desconocidos y no son tiempo de actividad medido.",
  healthEnable: "Supervisar este servicio",
  healthDescription:
    "Al activarlo, Nexa Home envía una petición HTTP GET a esta dirección. Solo las respuestas 2xx indican disponibilidad; no se siguen redirecciones.",
  healthUrl: "URL de comprobación",
  healthUrlHint:
    "Usa una dirección de confianza accesible desde el servidor. Esta URL es privada y se incluye en las copias de seguridad.",
  healthInterval: "Intervalo de comprobación (segundos)",
  healthIntervalHint:
    "30–86400 segundos. Una carga elevada puede retrasar las comprobaciones.",
  invalidHealthUrl:
    "Introduce una URL HTTP(S) válida sin credenciales ni fragmentos.",
  invalidHealthInterval: "Introduce un número entero entre 30 y 86400.",
  healthUp: "Disponible",
  healthDown: "No disponible",
  healthUnknown: "Estado desconocido",
  healthLastChecked: "Última comprobación: {time}",
  healthSavedStatus: "Estado de la comprobación guardada",
  healthSavedHint:
    "Este estado refleja los ajustes guardados, no los cambios sin guardar.",
  healthDisabled: "Supervisión desactivada",
  healthReasonHttp: "Respuesta HTTP inesperada",
  healthReasonTimeout: "La solicitud agotó el tiempo de espera",
  healthReasonDNS: "Falló la consulta DNS",
  healthReasonTLS: "Falló la verificación del certificado TLS",
  healthReasonNetwork: "Falló la solicitud de red",
  healthHistory: "Eventos recientes de estado",
  healthHistoryHint:
    "Solo se muestran cambios recientes. Los períodos sin supervisión son desconocidos; esto no calcula el tiempo de actividad.",
  healthHistoryEmpty: "No hay eventos recientes de estado.",
  healthHistoryStarted: "Supervisión iniciada o reiniciada",
  restoreAccessTransition: "Al validar: {current}; tras restaurar: {restored}.",
  restoreHealthTargets: "Destinos de comprobación ({count})",
  healthRestoreWarning:
    "Las comprobaciones restauradas contactarán con sus direcciones configuradas. Restaura solo copias de confianza.",
};

export const healthFr: HealthMessages = {
  healthTitle: "Contrôle de disponibilité",
  healthOverview: "Vue d’ensemble de la disponibilité",
  healthNotificationState: "État de notification confirmé : {state}",
  healthNotificationHint:
    "Cet état ne confirme pas la distribution d’une notification.",
  healthOverviewIntro:
    "Dernier état de tous les services, y compris ceux qui sont masqués.",
  healthFilter: "Filtrer par état",
  healthAllStatuses: "Tous les états",
  healthOverviewHistoryHint:
    "Les 100 derniers événements de tous les services. Les périodes sans surveillance sont inconnues et ne constituent pas une disponibilité mesurée.",
  healthEnable: "Surveiller ce service",
  healthDescription:
    "Une fois activé, Nexa Home envoie une requête HTTP GET à cette adresse. Seules les réponses 2xx indiquent une disponibilité ; les redirections ne sont pas suivies.",
  healthUrl: "URL de contrôle",
  healthUrlHint:
    "Utilisez une adresse fiable accessible depuis le serveur. Cette URL est privée et incluse dans les sauvegardes.",
  healthInterval: "Intervalle de contrôle (secondes)",
  healthIntervalHint:
    "30–86400 secondes. Une charge élevée peut retarder les contrôles.",
  invalidHealthUrl:
    "Saisissez une URL HTTP(S) valide sans identifiants ni fragment.",
  invalidHealthInterval: "Saisissez un nombre entier de 30 à 86400.",
  healthUp: "Disponible",
  healthDown: "Indisponible",
  healthUnknown: "État inconnu",
  healthLastChecked: "Dernier contrôle : {time}",
  healthSavedStatus: "État du contrôle enregistré",
  healthSavedHint:
    "Cet état reflète les paramètres enregistrés, pas les modifications non enregistrées.",
  healthDisabled: "Surveillance désactivée",
  healthReasonHttp: "Réponse HTTP inattendue",
  healthReasonTimeout: "Délai de la requête dépassé",
  healthReasonDNS: "Échec de la résolution DNS",
  healthReasonTLS: "Échec de la vérification du certificat TLS",
  healthReasonNetwork: "Échec de la requête réseau",
  healthHistory: "Événements récents de disponibilité",
  healthHistoryHint:
    "Seuls les changements récents sont affichés. Les périodes sans surveillance sont inconnues ; ceci ne calcule pas le temps de disponibilité.",
  healthHistoryEmpty: "Aucun événement récent de disponibilité.",
  healthHistoryStarted: "Surveillance démarrée ou redémarrée",
  restoreAccessTransition:
    "Lors de la validation : {current} ; après restauration : {restored}.",
  restoreHealthTargets: "Cibles des contrôles ({count})",
  healthRestoreWarning:
    "Les contrôles restaurés contacteront les adresses configurées. Restaurez uniquement des sauvegardes fiables.",
};

export const healthDe: HealthMessages = {
  healthTitle: "Zustandsprüfung",
  healthOverview: "Zustandsübersicht",
  healthNotificationState: "Bestätigter Benachrichtigungszustand: {state}",
  healthNotificationHint:
    "Dieser Zustand bestätigt keine Zustellung einer Benachrichtigung.",
  healthOverviewIntro:
    "Aktueller Zustand aller Dienste, einschließlich ausgeblendeter Dienste.",
  healthFilter: "Nach Zustand filtern",
  healthAllStatuses: "Alle Zustände",
  healthOverviewHistoryHint:
    "Die neuesten 100 Ereignisse aller Dienste. Überwachungslücken sind unbekannt und keine gemessene Betriebszeit.",
  healthEnable: "Diesen Dienst überwachen",
  healthDescription:
    "Wenn aktiviert, sendet Nexa Home eine HTTP-GET-Anfrage an diese Adresse. Nur 2xx-Antworten gelten als verfügbar; Weiterleitungen werden nicht verfolgt.",
  healthUrl: "URL der Zustandsprüfung",
  healthUrlHint:
    "Verwende eine vertrauenswürdige Adresse, die der Server erreichen kann. Diese URL ist privat und in Sicherungen enthalten.",
  healthInterval: "Prüfintervall (Sekunden)",
  healthIntervalHint:
    "30–86400 Sekunden. Bei hoher Auslastung können Prüfungen verzögert werden.",
  invalidHealthUrl:
    "Gib eine gültige HTTP(S)-URL ohne Zugangsdaten oder Fragment ein.",
  invalidHealthInterval: "Gib eine ganze Zahl von 30 bis 86400 ein.",
  healthUp: "Verfügbar",
  healthDown: "Nicht verfügbar",
  healthUnknown: "Status unbekannt",
  healthLastChecked: "Zuletzt geprüft: {time}",
  healthSavedStatus: "Status der gespeicherten Zustandsprüfung",
  healthSavedHint:
    "Dieser Status bezieht sich auf gespeicherte Einstellungen, nicht auf ungespeicherte Änderungen.",
  healthDisabled: "Überwachung deaktiviert",
  healthReasonHttp: "Unerwartete HTTP-Antwort",
  healthReasonTimeout: "Zeitüberschreitung bei der Anfrage",
  healthReasonDNS: "DNS-Auflösung fehlgeschlagen",
  healthReasonTLS: "Prüfung des TLS-Zertifikats fehlgeschlagen",
  healthReasonNetwork: "Netzwerkanfrage fehlgeschlagen",
  healthHistory: "Letzte Zustandsereignisse",
  healthHistoryHint:
    "Nur jüngste Änderungen werden angezeigt. Zeiträume ohne Überwachung sind unbekannt; dies ist keine Verfügbarkeitsberechnung.",
  healthHistoryEmpty: "Keine jüngsten Zustandsereignisse.",
  healthHistoryStarted: "Überwachung gestartet oder neu gestartet",
  restoreAccessTransition:
    "Bei der Prüfung: {current}; nach der Wiederherstellung: {restored}.",
  restoreHealthTargets: "Ziele der Zustandsprüfung ({count})",
  healthRestoreWarning:
    "Wiederhergestellte Zustandsprüfungen kontaktieren ihre konfigurierten Adressen. Stelle nur vertrauenswürdige Sicherungen wieder her.",
};

export const healthPtBR: HealthMessages = {
  healthTitle: "Verificação de integridade",
  healthOverview: "Visão geral de integridade",
  healthNotificationState: "Estado de notificação confirmado: {state}",
  healthNotificationHint:
    "Este estado não confirma a entrega de uma notificação.",
  healthOverviewIntro:
    "Estado mais recente de todos os serviços, incluindo os ocultos.",
  healthFilter: "Filtrar por estado",
  healthAllStatuses: "Todos os estados",
  healthOverviewHistoryHint:
    "Os 100 eventos mais recentes de todos os serviços. Períodos sem monitoramento são desconhecidos e não são tempo de atividade medido.",
  healthEnable: "Monitorar este serviço",
  healthDescription:
    "Quando ativado, o Nexa Home envia uma solicitação HTTP GET para este endereço. Apenas respostas 2xx indicam disponibilidade; redirecionamentos não são seguidos.",
  healthUrl: "URL de verificação",
  healthUrlHint:
    "Use um endereço confiável acessível pelo servidor. Esta URL é privada e incluída nos backups.",
  healthInterval: "Intervalo de verificação (segundos)",
  healthIntervalHint:
    "30–86400 segundos. Uma carga elevada pode atrasar as verificações.",
  invalidHealthUrl:
    "Digite uma URL HTTP(S) válida sem credenciais ou fragmentos.",
  invalidHealthInterval: "Digite um número inteiro entre 30 e 86400.",
  healthUp: "Disponível",
  healthDown: "Indisponível",
  healthUnknown: "Estado desconhecido",
  healthLastChecked: "Última verificação: {time}",
  healthSavedStatus: "Estado da verificação salva",
  healthSavedHint:
    "Este estado reflete os ajustes salvos, não as alterações ainda não salvas.",
  healthDisabled: "Monitoramento desativado",
  healthReasonHttp: "Resposta HTTP inesperada",
  healthReasonTimeout: "A solicitação excedeu o tempo limite",
  healthReasonDNS: "Falha na consulta DNS",
  healthReasonTLS: "Falha na verificação do certificado TLS",
  healthReasonNetwork: "Falha na solicitação de rede",
  healthHistory: "Eventos recentes de integridade",
  healthHistoryHint:
    "Somente alterações recentes são exibidas. Períodos sem monitoramento são desconhecidos; isto não calcula o tempo de atividade.",
  healthHistoryEmpty: "Nenhum evento recente de integridade.",
  healthHistoryStarted: "Monitoramento iniciado ou reiniciado",
  restoreAccessTransition:
    "Na validação: {current}; após restaurar: {restored}.",
  restoreHealthTargets: "Destinos das verificações ({count})",
  healthRestoreWarning:
    "As verificações restauradas acessarão os endereços configurados. Restaure apenas backups confiáveis.",
};

export const healthRu: HealthMessages = {
  healthTitle: "Проверка состояния",
  healthOverview: "Обзор состояния",
  healthNotificationState: "Подтверждённое состояние уведомления: {state}",
  healthNotificationHint: "Это состояние не подтверждает доставку уведомления.",
  healthOverviewIntro: "Последнее состояние всех сервисов, включая скрытые.",
  healthFilter: "Фильтр по состоянию",
  healthAllStatuses: "Все состояния",
  healthOverviewHistoryHint:
    "Последние 100 событий всех сервисов. Периоды без мониторинга неизвестны и не являются измеренным временем работы.",
  healthEnable: "Отслеживать этот сервис",
  healthDescription:
    "После включения Nexa Home отправляет HTTP GET по указанному адресу. Доступность подтверждают только ответы 2xx; перенаправления не выполняются.",
  healthUrl: "URL проверки состояния",
  healthUrlHint:
    "Укажите доверенный адрес, доступный серверу. Этот URL не публикуется, но включается в резервные копии.",
  healthInterval: "Интервал проверки (секунды)",
  healthIntervalHint:
    "30–86400 секунд. При высокой нагрузке проверки могут задерживаться.",
  invalidHealthUrl:
    "Укажите корректный HTTP(S) URL без учётных данных и фрагмента.",
  invalidHealthInterval: "Введите целое число от 30 до 86400.",
  healthUp: "Доступен",
  healthDown: "Недоступен",
  healthUnknown: "Состояние неизвестно",
  healthLastChecked: "Последняя проверка: {time}",
  healthSavedStatus: "Состояние сохранённой проверки",
  healthSavedHint:
    "Состояние отражает сохранённые настройки, а не несохранённые изменения.",
  healthDisabled: "Мониторинг отключён",
  healthReasonHttp: "Неожиданный ответ HTTP",
  healthReasonTimeout: "Время ожидания запроса истекло",
  healthReasonDNS: "Не удалось разрешить DNS-имя",
  healthReasonTLS: "Не удалось проверить сертификат TLS",
  healthReasonNetwork: "Ошибка сетевого запроса",
  healthHistory: "Последние события состояния",
  healthHistoryHint:
    "Показаны только недавние изменения. Периоды без мониторинга неизвестны; это не расчёт времени доступности.",
  healthHistoryEmpty: "Недавних событий состояния нет.",
  healthHistoryStarted: "Мониторинг запущен или перезапущен",
  restoreAccessTransition:
    "При проверке: {current}; после восстановления: {restored}.",
  restoreHealthTargets: "Адреса проверки состояния ({count})",
  healthRestoreWarning:
    "Восстановленные проверки обратятся к настроенным адресам. Восстанавливайте только доверенные резервные копии.",
};

export const healthAr: HealthMessages = {
  healthTitle: "فحص الحالة",
  healthOverview: "نظرة عامة على الحالة",
  healthNotificationState: "حالة الإشعار المؤكدة: {state}",
  healthNotificationHint: "هذه الحالة لا تؤكد تسليم الإشعار.",
  healthOverviewIntro: "أحدث حالة لجميع الخدمات، بما فيها الخدمات المخفية.",
  healthFilter: "التصفية حسب الحالة",
  healthAllStatuses: "كل الحالات",
  healthOverviewHistoryHint:
    "أحدث \u{2066}100\u{2069} حدث لجميع الخدمات. فترات انقطاع المراقبة مجهولة وليست وقت تشغيل مقاساً.",
  healthEnable: "مراقبة هذه الخدمة",
  healthDescription:
    "عند التفعيل، يرسل Nexa Home طلب \u{2066}HTTP GET\u{2069} إلى هذا العنوان. تشير استجابات \u{2066}2xx\u{2069} فقط إلى التوفر؛ ولا تُتبع إعادة التوجيه.",
  healthUrl: "عنوان فحص الحالة",
  healthUrlHint:
    "استخدم عنوانًا موثوقًا يمكن للخادم الوصول إليه. هذا العنوان خاص ويُدرج في النسخ الاحتياطية.",
  healthInterval: "الفاصل بين الفحوص (بالثواني)",
  healthIntervalHint:
    "\u{2066}30–86400\u{2069} ثانية. قد تتأخر الفحوص عند ارتفاع الحمل.",
  invalidHealthUrl:
    "أدخل عنوان \u{2066}HTTP(S)\u{2069} صالحًا دون بيانات اعتماد أو جزء مرجعي.",
  invalidHealthInterval:
    "أدخل عددًا صحيحًا من \u{2066}30\u{2069} إلى \u{2066}86400\u{2069}.",
  healthUp: "متاح",
  healthDown: "غير متاح",
  healthUnknown: "الحالة غير معروفة",
  healthLastChecked: "آخر فحص: {time}",
  healthSavedStatus: "حالة فحص الإعدادات المحفوظة",
  healthSavedHint:
    "تعكس هذه الحالة الإعدادات المحفوظة، وليس التغييرات غير المحفوظة.",
  healthDisabled: "المراقبة معطّلة",
  healthReasonHttp: "استجابة \u{2066}HTTP\u{2069} غير متوقعة",
  healthReasonTimeout: "انتهت مهلة الطلب",
  healthReasonDNS: "فشل البحث عن \u{2066}DNS\u{2069}",
  healthReasonTLS: "فشل التحقق من شهادة \u{2066}TLS\u{2069}",
  healthReasonNetwork: "فشل طلب الشبكة",
  healthHistory: "أحداث الحالة الأخيرة",
  healthHistoryHint:
    "تُعرض التغييرات الأخيرة فقط. الفترات دون مراقبة غير معروفة؛ وهذا ليس حسابًا لمدة التوفر.",
  healthHistoryEmpty: "لا توجد أحداث حالة حديثة.",
  healthHistoryStarted: "بدأت المراقبة أو أُعيد تشغيلها",
  restoreAccessTransition: "عند التحقق: {current}؛ بعد الاستعادة: {restored}.",
  restoreHealthTargets: "عناوين فحص الحالة (\u{2066}{count}\u{2069})",
  healthRestoreWarning:
    "ستتصل فحوص الحالة المستعادة بالعناوين المحددة لها. استعد النسخ الاحتياطية الموثوقة فقط.",
};

export const healthHi: HealthMessages = {
  healthTitle: "स्थिति जाँच",
  healthOverview: "स्थिति का अवलोकन",
  healthNotificationState: "पुष्ट सूचना स्थिति: {state}",
  healthNotificationHint: "यह स्थिति सूचना की डिलीवरी की पुष्टि नहीं करती।",
  healthOverviewIntro: "छिपी सेवाओं सहित सभी सेवाओं की नवीनतम स्थिति देखें।",
  healthFilter: "स्थिति के अनुसार फ़िल्टर करें",
  healthAllStatuses: "सभी स्थितियाँ",
  healthOverviewHistoryHint:
    "सभी सेवाओं के नवीनतम 100 इवेंट। निगरानी के बिना अवधि अज्ञात है और मापा गया अपटाइम नहीं है।",
  healthEnable: "इस सेवा की निगरानी करें",
  healthDescription:
    "सक्षम होने पर Nexa Home इस पते पर HTTP GET भेजता है। केवल 2xx प्रतिक्रियाएँ उपलब्ध मानी जाती हैं; रीडायरेक्ट का पालन नहीं किया जाता।",
  healthUrl: "स्थिति जाँच URL",
  healthUrlHint:
    "ऐसा भरोसेमंद पता दें जिसे सर्वर एक्सेस कर सके। यह URL निजी है और बैकअप में शामिल होता है।",
  healthInterval: "जाँच अंतराल (सेकंड)",
  healthIntervalHint:
    "30–86400 सेकंड। अधिक काम होने पर जाँच में देरी हो सकती है।",
  invalidHealthUrl:
    "क्रेडेंशियल या फ़्रैगमेंट के बिना मान्य HTTP(S) URL दर्ज करें।",
  invalidHealthInterval: "30 से 86400 के बीच पूर्ण संख्या दर्ज करें।",
  healthUp: "उपलब्ध",
  healthDown: "अनुपलब्ध",
  healthUnknown: "स्थिति अज्ञात",
  healthLastChecked: "पिछली जाँच: {time}",
  healthSavedStatus: "सहेजी गई स्थिति जाँच का नतीजा",
  healthSavedHint:
    "यह स्थिति सहेजी गई सेटिंग दिखाती है, बिना सहेजे बदलाव नहीं।",
  healthDisabled: "निगरानी बंद है",
  healthReasonHttp: "अप्रत्याशित HTTP प्रतिक्रिया",
  healthReasonTimeout: "अनुरोध का समय समाप्त हुआ",
  healthReasonDNS: "DNS खोज विफल हुई",
  healthReasonTLS: "TLS प्रमाणपत्र की जाँच विफल हुई",
  healthReasonNetwork: "नेटवर्क अनुरोध विफल हुआ",
  healthHistory: "हाल के स्थिति इवेंट",
  healthHistoryHint:
    "केवल हाल के बदलाव दिखाए जाते हैं। निगरानी के बिना अवधि अज्ञात है; यह अपटाइम की गणना नहीं है।",
  healthHistoryEmpty: "हाल का कोई स्थिति इवेंट नहीं है।",
  healthHistoryStarted: "निगरानी शुरू या फिर से शुरू हुई",
  restoreAccessTransition: "जाँच के समय: {current}; बहाली के बाद: {restored}।",
  restoreHealthTargets: "स्थिति जाँच के पते ({count})",
  healthRestoreWarning:
    "बहाल की गई स्थिति जाँचें अपने निर्धारित पतों से जुड़ेंगी। केवल भरोसेमंद बैकअप बहाल करें।",
};
