export const backupReminderEn = {
  backupReminderTitle: "Backup reminder",
  backupReminderEmpty:
    "No configuration backup with images is recorded in this browser. Consider exporting one.",
  backupReminderUnavailable:
    "This browser could not store or read the reminder. Keep your own backup schedule.",
  backupReminderLast: "Last configuration backup with images started:",
  backupReminderDue:
    "It has been at least 30 days; consider exporting a new backup.",
  backupReminderHint:
    "Only the download start time is stored in this browser. It cannot verify that a file was saved or kept off-site.",
  backupReminderAction: "Open backup",
} as const;
type BackupReminderMessages = Record<keyof typeof backupReminderEn, string>;

export const backupReminderZhHant: BackupReminderMessages = {
  backupReminderTitle: "備份提醒",
  backupReminderEmpty: "此瀏覽器沒有包含圖片的組態備份紀錄。建議匯出一份備份。",
  backupReminderUnavailable: "此瀏覽器無法儲存或讀取提醒，請自行安排備份時間。",
  backupReminderLast: "上次開始下載包含圖片的組態備份：",
  backupReminderDue: "已超過或達到 30 天，建議重新匯出備份。",
  backupReminderHint:
    "此瀏覽器只記錄開始下載的時間，無法確認檔案已儲存或已有異地副本。",
  backupReminderAction: "前往備份",
};
export const backupReminderZhHans: BackupReminderMessages = {
  backupReminderTitle: "备份提醒",
  backupReminderEmpty: "此浏览器没有包含图片的配置备份记录。建议导出一份备份。",
  backupReminderUnavailable: "此浏览器无法保存或读取提醒，请自行安排备份时间。",
  backupReminderLast: "上次开始下载包含图片的配置备份：",
  backupReminderDue: "已达到或超过 30 天，建议重新导出备份。",
  backupReminderHint:
    "此浏览器仅记录开始下载的时间，无法确认文件已保存或已有异地副本。",
  backupReminderAction: "前往备份",
};
export const backupReminderJa: BackupReminderMessages = {
  backupReminderTitle: "バックアップのリマインダー",
  backupReminderEmpty:
    "このブラウザーに画像を含む設定バックアップの記録はありません。エクスポートを検討してください。",
  backupReminderUnavailable:
    "このブラウザーではリマインダーを保存または読み取れません。別途バックアップの予定を管理してください。",
  backupReminderLast: "画像を含む設定バックアップの前回のダウンロード開始：",
  backupReminderDue:
    "30 日以上経過しています。新しいバックアップのエクスポートを検討してください。",
  backupReminderHint:
    "このブラウザーにはダウンロード開始時刻のみを保存します。ファイルの保存や遠隔地での保管は確認できません。",
  backupReminderAction: "バックアップを開く",
};
export const backupReminderKo: BackupReminderMessages = {
  backupReminderTitle: "백업 알림",
  backupReminderEmpty:
    "이 브라우저에 이미지를 포함한 구성 백업 기록이 없습니다. 백업 내보내기를 고려하세요.",
  backupReminderUnavailable:
    "이 브라우저에서 알림을 저장하거나 읽을 수 없습니다. 별도로 백업 일정을 관리하세요.",
  backupReminderLast: "이미지를 포함한 구성 백업의 마지막 다운로드 시작:",
  backupReminderDue: "30일 이상 지났습니다. 새 백업을 내보내는 것이 좋습니다.",
  backupReminderHint:
    "이 브라우저에는 다운로드 시작 시간만 저장됩니다. 파일 저장이나 외부 보관 여부는 확인할 수 없습니다.",
  backupReminderAction: "백업 열기",
};
export const backupReminderEs: BackupReminderMessages = {
  backupReminderTitle: "Recordatorio de copias",
  backupReminderEmpty:
    "Este navegador no tiene registro de una copia de configuración con imágenes. Considera exportar una.",
  backupReminderUnavailable:
    "Este navegador no pudo guardar o leer el recordatorio. Mantén tu propio calendario de copias.",
  backupReminderLast:
    "Último inicio de descarga de copia de configuración con imágenes:",
  backupReminderDue:
    "Han pasado al menos 30 días; considera exportar una copia nueva.",
  backupReminderHint:
    "Este navegador solo guarda la hora de inicio de descarga. No puede verificar que el archivo se haya guardado o esté fuera del equipo.",
  backupReminderAction: "Abrir copias",
};
export const backupReminderFr: BackupReminderMessages = {
  backupReminderTitle: "Rappel de sauvegarde",
  backupReminderEmpty:
    "Aucune sauvegarde de configuration avec images n’est enregistrée dans ce navigateur. Pensez à en exporter une.",
  backupReminderUnavailable:
    "Ce navigateur ne peut pas enregistrer ou lire le rappel. Gérez votre propre calendrier de sauvegarde.",
  backupReminderLast:
    "Dernier début de téléchargement d’une sauvegarde de configuration avec images :",
  backupReminderDue:
    "Au moins 30 jours se sont écoulés ; pensez à exporter une nouvelle sauvegarde.",
  backupReminderHint:
    "Ce navigateur ne conserve que l’heure de début du téléchargement. Il ne peut pas vérifier que le fichier est enregistré ou conservé hors site.",
  backupReminderAction: "Ouvrir les sauvegardes",
};
export const backupReminderDe: BackupReminderMessages = {
  backupReminderTitle: "Sicherungserinnerung",
  backupReminderEmpty:
    "In diesem Browser ist keine Konfigurationssicherung mit Bildern verzeichnet. Erwäge einen Export.",
  backupReminderUnavailable:
    "Dieser Browser konnte die Erinnerung nicht speichern oder lesen. Verwalte deinen Sicherungsplan selbst.",
  backupReminderLast:
    "Letzter Downloadstart einer Konfigurationssicherung mit Bildern:",
  backupReminderDue:
    "Es sind mindestens 30 Tage vergangen; erwäge einen neuen Sicherungsexport.",
  backupReminderHint:
    "Dieser Browser speichert nur den Downloadstart. Er kann nicht prüfen, ob die Datei gespeichert oder extern aufbewahrt wurde.",
  backupReminderAction: "Sicherung öffnen",
};
export const backupReminderPtBR: BackupReminderMessages = {
  backupReminderTitle: "Lembrete de backup",
  backupReminderEmpty:
    "Não há registro neste navegador de um backup de configuração com imagens. Considere exportar um.",
  backupReminderUnavailable:
    "Este navegador não conseguiu salvar ou ler o lembrete. Mantenha seu próprio calendário de backups.",
  backupReminderLast:
    "Último início de download de backup de configuração com imagens:",
  backupReminderDue:
    "Já se passaram pelo menos 30 dias; considere exportar um novo backup.",
  backupReminderHint:
    "Este navegador armazena apenas o início do download. Ele não pode verificar se o arquivo foi salvo ou mantido fora do local.",
  backupReminderAction: "Abrir backup",
};
export const backupReminderRu: BackupReminderMessages = {
  backupReminderTitle: "Напоминание о резервной копии",
  backupReminderEmpty:
    "В этом браузере нет записи о резервной копии конфигурации с изображениями. Рекомендуется экспортировать её.",
  backupReminderUnavailable:
    "Браузеру не удалось сохранить или прочитать напоминание. Ведите собственное расписание резервного копирования.",
  backupReminderLast:
    "Последнее начало загрузки копии конфигурации с изображениями:",
  backupReminderDue:
    "Прошло не менее 30 дней; рекомендуется экспортировать новую копию.",
  backupReminderHint:
    "Браузер хранит только время начала загрузки. Он не может проверить, сохранён ли файл и хранится ли копия отдельно.",
  backupReminderAction: "Открыть резервные копии",
};
export const backupReminderAr: BackupReminderMessages = {
  backupReminderTitle: "تذكير النسخ الاحتياطي",
  backupReminderEmpty:
    "لا يوجد في هذا المتصفح سجل لنسخة إعدادات احتياطية مع الصور. يُنصح بتصدير نسخة.",
  backupReminderUnavailable:
    "تعذّر على المتصفح حفظ التذكير أو قراءته. احتفظ بجدول نسخ احتياطي خاص بك.",
  backupReminderLast: "آخر بدء تنزيل لنسخة الإعدادات مع الصور:",
  backupReminderDue: "مرّ 30 يوماً على الأقل؛ يُنصح بتصدير نسخة جديدة.",
  backupReminderHint:
    "يحفظ هذا المتصفح وقت بدء التنزيل فقط، ولا يمكنه التحقق من حفظ الملف أو وجود نسخة خارج الموقع.",
  backupReminderAction: "فتح النسخ الاحتياطي",
};
export const backupReminderHi: BackupReminderMessages = {
  backupReminderTitle: "बैकअप अनुस्मारक",
  backupReminderEmpty:
    "इस ब्राउज़र में चित्रों सहित कॉन्फ़िगरेशन बैकअप का कोई रिकॉर्ड नहीं है। बैकअप निर्यात करने पर विचार करें।",
  backupReminderUnavailable:
    "यह ब्राउज़र अनुस्मारक सहेज या पढ़ नहीं सका। अपना बैकअप कार्यक्रम अलग से रखें।",
  backupReminderLast:
    "चित्रों सहित कॉन्फ़िगरेशन बैकअप का पिछला डाउनलोड शुरू हुआ:",
  backupReminderDue:
    "कम से कम 30 दिन हो गए हैं; नया बैकअप निर्यात करने पर विचार करें।",
  backupReminderHint:
    "यह ब्राउज़र केवल डाउनलोड शुरू होने का समय रखता है। यह पुष्टि नहीं कर सकता कि फ़ाइल सहेजी गई या दूसरी जगह रखी गई है।",
  backupReminderAction: "बैकअप खोलें",
};
