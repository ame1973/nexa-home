export const serviceImportEn = {
  serviceImportTitle: "Import services",
  serviceImportIntro:
    "Preview a CSV file, then add valid new services. Imported services are hidden, and no addresses are contacted.",
  serviceImportFile: "CSV file",
  serviceImportHelp:
    "UTF-8 CSV, up to 1 MiB and 5000 rows. Required columns: name, url. Optional: category, tags. Separate tags with semicolons.",
  serviceImportPreview: "Preview import",
  serviceImportReady: "{count} ready",
  serviceImportDuplicates: "{count} duplicate URLs skipped",
  serviceImportInvalid: "{count} invalid rows skipped",
  serviceImportLine: "Line {line}",
  serviceImportReadyStatus: "Ready",
  serviceImportDuplicateStatus: "Duplicate URL",
  serviceImportInvalidStatus: "Invalid",
  serviceImportFieldCount: "Column count does not match the header.",
  serviceImportInvalidField: "Invalid field: {field}.",
  serviceImportInvalidCSV:
    "Invalid CSV. Check the headers, quoting and UTF-8 encoding.",
  serviceImportTooLarge: "The CSV file must be at most 1 MiB.",
  serviceImportConfirmTitle: "Import {count} services?",
  serviceImportConfirmDescription:
    "Valid new services are added as hidden. Missing categories and tags are created; duplicate and invalid rows are skipped. All additions succeed together or none do.",
  serviceImportDone: "{count} services imported.",
  serviceImportChanged:
    "The configuration changed or conflicted. Preview the file again.",
  serviceImportLimit:
    "The import exceeds a catalog or position limit. No services were added.",
} as const;
type Messages = Record<keyof typeof serviceImportEn, string>;

export const serviceImportZhHant: Messages = {
  serviceImportTitle: "匯入服務",
  serviceImportIntro:
    "先預覽 CSV，再新增有效且未重複的服務。匯入的服務預設隱藏，不會連線至任何網址。",
  serviceImportFile: "CSV 檔案",
  serviceImportHelp:
    "UTF-8 CSV，最多 1 MiB、5000 筆資料。必填欄位：name、url；選填：category、tags。多個標籤以分號分隔。",
  serviceImportPreview: "預覽匯入",
  serviceImportReady: "{count} 筆可匯入",
  serviceImportDuplicates: "略過 {count} 筆重複網址",
  serviceImportInvalid: "略過 {count} 筆無效資料",
  serviceImportLine: "第 {line} 行",
  serviceImportReadyStatus: "可匯入",
  serviceImportDuplicateStatus: "網址重複",
  serviceImportInvalidStatus: "無效",
  serviceImportFieldCount: "欄位數量與標題列不符。",
  serviceImportInvalidField: "欄位無效：{field}。",
  serviceImportInvalidCSV: "CSV 無效，請檢查標題列、引號與 UTF-8 編碼。",
  serviceImportTooLarge: "CSV 檔案上限為 1 MiB。",
  serviceImportConfirmTitle: "要匯入 {count} 個服務嗎？",
  serviceImportConfirmDescription:
    "有效的新服務會以隱藏狀態新增，缺少的分類與標籤會自動建立；重複與無效的資料會略過。所有新增項目會一起成功或一起取消。",
  serviceImportDone: "已匯入 {count} 個服務。",
  serviceImportChanged: "組態已變更或發生衝突，請重新預覽檔案。",
  serviceImportLimit: "匯入超過服務、分類、標籤或排序上限；沒有新增任何服務。",
};
export const serviceImportZhHans: Messages = {
  serviceImportTitle: "导入服务",
  serviceImportIntro:
    "先预览 CSV，再添加有效且不重复的服务。导入的服务默认隐藏，不会连接任何地址。",
  serviceImportFile: "CSV 文件",
  serviceImportHelp:
    "UTF-8 CSV，最多 1 MiB、5000 条数据。必填列：name、url；可选：category、tags。多个标签用分号分隔。",
  serviceImportPreview: "预览导入",
  serviceImportReady: "{count} 条可导入",
  serviceImportDuplicates: "跳过 {count} 条重复地址",
  serviceImportInvalid: "跳过 {count} 条无效数据",
  serviceImportLine: "第 {line} 行",
  serviceImportReadyStatus: "可导入",
  serviceImportDuplicateStatus: "地址重复",
  serviceImportInvalidStatus: "无效",
  serviceImportFieldCount: "列数与标题行不匹配。",
  serviceImportInvalidField: "字段无效：{field}。",
  serviceImportInvalidCSV: "CSV 无效，请检查标题行、引号和 UTF-8 编码。",
  serviceImportTooLarge: "CSV 文件上限为 1 MiB。",
  serviceImportConfirmTitle: "导入 {count} 个服务？",
  serviceImportConfirmDescription:
    "有效的新服务将以隐藏状态添加，并自动创建缺少的分类和标签；重复及无效数据会被跳过。所有新增项要么全部成功，要么全部取消。",
  serviceImportDone: "已导入 {count} 个服务。",
  serviceImportChanged: "配置已更改或发生冲突，请重新预览文件。",
  serviceImportLimit: "导入超出服务、分类、标签或排序上限；没有添加服务。",
};
export const serviceImportJa: Messages = {
  serviceImportTitle: "サービスをインポート",
  serviceImportIntro:
    "CSV をプレビューし、有効な新規サービスを追加します。追加したサービスは非表示で、アドレスへの接続は行いません。",
  serviceImportFile: "CSV ファイル",
  serviceImportHelp:
    "UTF-8 CSV、最大 1 MiB、5000 行。必須列：name、url。任意列：category、tags。タグはセミコロンで区切ります。",
  serviceImportPreview: "インポートをプレビュー",
  serviceImportReady: "インポート可能：{count} 件",
  serviceImportDuplicates: "重複 URL をスキップ：{count} 件",
  serviceImportInvalid: "無効な行をスキップ：{count} 件",
  serviceImportLine: "{line} 行目",
  serviceImportReadyStatus: "インポート可能",
  serviceImportDuplicateStatus: "URL が重複",
  serviceImportInvalidStatus: "無効",
  serviceImportFieldCount: "列数がヘッダーと一致しません。",
  serviceImportInvalidField: "無効な項目：{field}。",
  serviceImportInvalidCSV:
    "CSV が無効です。ヘッダー、引用符、UTF-8 エンコードを確認してください。",
  serviceImportTooLarge: "CSV ファイルは 1 MiB 以下にしてください。",
  serviceImportConfirmTitle: "{count} 件のサービスをインポートしますか？",
  serviceImportConfirmDescription:
    "有効な新規サービスを非表示で追加し、不足するカテゴリとタグを作成します。重複行と無効な行はスキップされ、追加はすべて成功するか取り消されます。",
  serviceImportDone: "{count} 件のサービスをインポートしました。",
  serviceImportChanged:
    "設定が変更されたか競合しました。ファイルを再度プレビューしてください。",
  serviceImportLimit:
    "サービス、カテゴリ、タグまたは順序の上限を超えます。サービスは追加されませんでした。",
};
export const serviceImportKo: Messages = {
  serviceImportTitle: "서비스 가져오기",
  serviceImportIntro:
    "CSV를 미리 본 뒤 유효한 새 서비스를 추가합니다. 가져온 서비스는 숨겨지며 주소에 접속하지 않습니다.",
  serviceImportFile: "CSV 파일",
  serviceImportHelp:
    "UTF-8 CSV, 최대 1 MiB 및 5000행. 필수 열: name, url. 선택 열: category, tags. 태그는 세미콜론으로 구분합니다.",
  serviceImportPreview: "가져오기 미리 보기",
  serviceImportReady: "가져오기 가능 {count}개",
  serviceImportDuplicates: "중복 URL {count}개 건너뜀",
  serviceImportInvalid: "잘못된 행 {count}개 건너뜀",
  serviceImportLine: "{line}행",
  serviceImportReadyStatus: "가져오기 가능",
  serviceImportDuplicateStatus: "중복 URL",
  serviceImportInvalidStatus: "유효하지 않음",
  serviceImportFieldCount: "열 수가 헤더와 일치하지 않습니다.",
  serviceImportInvalidField: "유효하지 않은 필드: {field}.",
  serviceImportInvalidCSV:
    "CSV가 유효하지 않습니다. 헤더, 따옴표와 UTF-8 인코딩을 확인하세요.",
  serviceImportTooLarge: "CSV 파일은 최대 1 MiB여야 합니다.",
  serviceImportConfirmTitle: "서비스 {count}개를 가져올까요?",
  serviceImportConfirmDescription:
    "유효한 새 서비스는 숨김 상태로 추가되며 없는 분류와 태그가 생성됩니다. 중복 및 잘못된 행은 건너뜁니다. 추가 작업은 모두 성공하거나 모두 취소됩니다.",
  serviceImportDone: "서비스 {count}개를 가져왔습니다.",
  serviceImportChanged:
    "구성이 변경되었거나 충돌했습니다. 파일을 다시 미리 보세요.",
  serviceImportLimit:
    "서비스, 분류, 태그 또는 순서 한도를 초과합니다. 서비스가 추가되지 않았습니다.",
};
export const serviceImportEs: Messages = {
  serviceImportTitle: "Importar servicios",
  serviceImportIntro:
    "Previsualiza un CSV y añade servicios nuevos válidos. Los servicios importados quedan ocultos y no se contacta con ninguna dirección.",
  serviceImportFile: "Archivo CSV",
  serviceImportHelp:
    "CSV UTF-8, hasta 1 MiB y 5000 filas. Columnas obligatorias: name, url. Opcionales: category, tags. Separa las etiquetas con punto y coma.",
  serviceImportPreview: "Previsualizar importación",
  serviceImportReady: "{count} listos",
  serviceImportDuplicates: "{count} URL duplicadas omitidas",
  serviceImportInvalid: "{count} filas no válidas omitidas",
  serviceImportLine: "Línea {line}",
  serviceImportReadyStatus: "Listo",
  serviceImportDuplicateStatus: "URL duplicada",
  serviceImportInvalidStatus: "No válido",
  serviceImportFieldCount: "El número de columnas no coincide con la cabecera.",
  serviceImportInvalidField: "Campo no válido: {field}.",
  serviceImportInvalidCSV:
    "CSV no válido. Comprueba las cabeceras, las comillas y la codificación UTF-8.",
  serviceImportTooLarge: "El archivo CSV no puede superar 1 MiB.",
  serviceImportConfirmTitle: "¿Importar {count} servicios?",
  serviceImportConfirmDescription:
    "Los servicios nuevos válidos se añadirán ocultos y se crearán las categorías y etiquetas que falten. Se omiten filas duplicadas o no válidas. Todas las adiciones se aplican juntas o se cancelan.",
  serviceImportDone: "Se importaron {count} servicios.",
  serviceImportChanged:
    "La configuración cambió o hubo un conflicto. Vuelve a previsualizar el archivo.",
  serviceImportLimit:
    "La importación supera un límite de servicios, categorías, etiquetas u orden. No se añadió ningún servicio.",
};
export const serviceImportFr: Messages = {
  serviceImportTitle: "Importer des services",
  serviceImportIntro:
    "Prévisualisez un CSV puis ajoutez les nouveaux services valides. Ils sont masqués et aucune adresse n’est contactée.",
  serviceImportFile: "Fichier CSV",
  serviceImportHelp:
    "CSV UTF-8, jusqu’à 1 MiB et 5000 lignes. Colonnes requises : name, url. Facultatives : category, tags. Séparez les étiquettes par des points-virgules.",
  serviceImportPreview: "Prévisualiser l’import",
  serviceImportReady: "{count} prêts",
  serviceImportDuplicates: "{count} URL en double ignorées",
  serviceImportInvalid: "{count} lignes invalides ignorées",
  serviceImportLine: "Ligne {line}",
  serviceImportReadyStatus: "Prêt",
  serviceImportDuplicateStatus: "URL en double",
  serviceImportInvalidStatus: "Invalide",
  serviceImportFieldCount:
    "Le nombre de colonnes ne correspond pas à l’en-tête.",
  serviceImportInvalidField: "Champ invalide : {field}.",
  serviceImportInvalidCSV:
    "CSV invalide. Vérifiez les en-têtes, les guillemets et l’encodage UTF-8.",
  serviceImportTooLarge: "Le fichier CSV ne doit pas dépasser 1 MiB.",
  serviceImportConfirmTitle: "Importer {count} services ?",
  serviceImportConfirmDescription:
    "Les nouveaux services valides sont ajoutés masqués et les catégories et étiquettes manquantes sont créées. Les doublons et lignes invalides sont ignorés. Les ajouts réussissent ensemble ou sont tous annulés.",
  serviceImportDone: "{count} services importés.",
  serviceImportChanged:
    "La configuration a changé ou présente un conflit. Prévisualisez à nouveau le fichier.",
  serviceImportLimit:
    "L’import dépasse une limite de services, catégories, étiquettes ou ordre. Aucun service n’a été ajouté.",
};
export const serviceImportDe: Messages = {
  serviceImportTitle: "Dienste importieren",
  serviceImportIntro:
    "Prüfe eine CSV-Vorschau und füge gültige neue Dienste hinzu. Importierte Dienste sind ausgeblendet; keine Adresse wird kontaktiert.",
  serviceImportFile: "CSV-Datei",
  serviceImportHelp:
    "UTF-8-CSV, bis zu 1 MiB und 5000 Zeilen. Erforderlich: name, url. Optional: category, tags. Schlagwörter mit Semikolon trennen.",
  serviceImportPreview: "Importvorschau anzeigen",
  serviceImportReady: "{count} bereit",
  serviceImportDuplicates: "{count} doppelte URLs übersprungen",
  serviceImportInvalid: "{count} ungültige Zeilen übersprungen",
  serviceImportLine: "Zeile {line}",
  serviceImportReadyStatus: "Bereit",
  serviceImportDuplicateStatus: "Doppelte URL",
  serviceImportInvalidStatus: "Ungültig",
  serviceImportFieldCount: "Die Spaltenzahl stimmt nicht mit dem Kopf überein.",
  serviceImportInvalidField: "Ungültiges Feld: {field}.",
  serviceImportInvalidCSV:
    "Ungültige CSV. Prüfe Kopfzeile, Anführungszeichen und UTF-8-Kodierung.",
  serviceImportTooLarge: "Die CSV-Datei darf höchstens 1 MiB groß sein.",
  serviceImportConfirmTitle: "{count} Dienste importieren?",
  serviceImportConfirmDescription:
    "Gültige neue Dienste werden ausgeblendet hinzugefügt und fehlende Kategorien und Schlagwörter erstellt. Doppelte und ungültige Zeilen werden übersprungen. Alle Ergänzungen gelingen zusammen oder werden zurückgerollt.",
  serviceImportDone: "{count} Dienste importiert.",
  serviceImportChanged:
    "Die Konfiguration wurde geändert oder steht in Konflikt. Zeige die Dateivorschau erneut an.",
  serviceImportLimit:
    "Der Import überschreitet eine Grenze für Dienste, Kategorien, Schlagwörter oder Reihenfolge. Es wurden keine Dienste hinzugefügt.",
};
export const serviceImportPtBR: Messages = {
  serviceImportTitle: "Importar serviços",
  serviceImportIntro:
    "Visualize um CSV e adicione serviços novos válidos. Os serviços importados ficam ocultos e nenhum endereço é acessado.",
  serviceImportFile: "Arquivo CSV",
  serviceImportHelp:
    "CSV UTF-8, até 1 MiB e 5000 linhas. Colunas obrigatórias: name, url. Opcionais: category, tags. Separe as etiquetas por ponto e vírgula.",
  serviceImportPreview: "Visualizar importação",
  serviceImportReady: "{count} prontos",
  serviceImportDuplicates: "{count} URLs duplicadas ignoradas",
  serviceImportInvalid: "{count} linhas inválidas ignoradas",
  serviceImportLine: "Linha {line}",
  serviceImportReadyStatus: "Pronto",
  serviceImportDuplicateStatus: "URL duplicada",
  serviceImportInvalidStatus: "Inválido",
  serviceImportFieldCount: "O número de colunas não corresponde ao cabeçalho.",
  serviceImportInvalidField: "Campo inválido: {field}.",
  serviceImportInvalidCSV:
    "CSV inválido. Verifique cabeçalhos, aspas e codificação UTF-8.",
  serviceImportTooLarge: "O arquivo CSV deve ter no máximo 1 MiB.",
  serviceImportConfirmTitle: "Importar {count} serviços?",
  serviceImportConfirmDescription:
    "Serviços novos válidos são adicionados como ocultos e categorias e etiquetas ausentes são criadas. Linhas duplicadas ou inválidas são ignoradas. Todas as adições são aplicadas juntas ou canceladas.",
  serviceImportDone: "{count} serviços importados.",
  serviceImportChanged:
    "A configuração mudou ou houve conflito. Visualize o arquivo novamente.",
  serviceImportLimit:
    "A importação excede um limite de serviços, categorias, etiquetas ou ordem. Nenhum serviço foi adicionado.",
};
export const serviceImportRu: Messages = {
  serviceImportTitle: "Импорт сервисов",
  serviceImportIntro:
    "Просмотрите CSV и добавьте новые допустимые сервисы. Они будут скрыты; обращения по адресам не выполняются.",
  serviceImportFile: "Файл CSV",
  serviceImportHelp:
    "CSV UTF-8, не более 1 MiB и 5000 строк. Обязательные столбцы: name, url. Необязательные: category, tags. Метки разделяются точкой с запятой.",
  serviceImportPreview: "Предпросмотр импорта",
  serviceImportReady: "Готово: {count}",
  serviceImportDuplicates: "Дублирующихся URL пропущено: {count}",
  serviceImportInvalid: "Недопустимых строк пропущено: {count}",
  serviceImportLine: "Строка {line}",
  serviceImportReadyStatus: "Готово",
  serviceImportDuplicateStatus: "Повтор URL",
  serviceImportInvalidStatus: "Недопустимо",
  serviceImportFieldCount: "Число столбцов не совпадает с заголовком.",
  serviceImportInvalidField: "Недопустимое поле: {field}.",
  serviceImportInvalidCSV:
    "Недопустимый CSV. Проверьте заголовки, кавычки и кодировку UTF-8.",
  serviceImportTooLarge: "Размер файла CSV не должен превышать 1 MiB.",
  serviceImportConfirmTitle: "Импортировать сервисы: {count}?",
  serviceImportConfirmDescription:
    "Новые допустимые сервисы будут добавлены скрытыми, недостающие категории и метки будут созданы. Дубликаты и недопустимые строки пропускаются. Все добавления выполняются вместе либо отменяются.",
  serviceImportDone: "Импортировано сервисов: {count}.",
  serviceImportChanged:
    "Конфигурация изменилась или возник конфликт. Повторите предпросмотр файла.",
  serviceImportLimit:
    "Импорт превышает предел сервисов, категорий, меток или порядка. Сервисы не добавлены.",
};
export const serviceImportAr: Messages = {
  serviceImportTitle: "استيراد الخدمات",
  serviceImportIntro:
    "عاين ملف CSV ثم أضف الخدمات الجديدة الصالحة. تكون الخدمات المستوردة مخفية ولا يُتصل بأي عنوان.",
  serviceImportFile: "ملف CSV",
  serviceImportHelp:
    "CSV بترميز UTF-8، حتى \u{2066}1 MiB\u{2069} و5000 صف. الأعمدة المطلوبة: name، url. الاختيارية: category، tags. افصل الوسوم بفاصلة منقوطة.",
  serviceImportPreview: "معاينة الاستيراد",
  serviceImportReady: "جاهز: {count}",
  serviceImportDuplicates: "عناوين مكررة متجاوزة: {count}",
  serviceImportInvalid: "صفوف غير صالحة متجاوزة: {count}",
  serviceImportLine: "السطر {line}",
  serviceImportReadyStatus: "جاهز",
  serviceImportDuplicateStatus: "عنوان مكرر",
  serviceImportInvalidStatus: "غير صالح",
  serviceImportFieldCount: "عدد الأعمدة لا يطابق الترويسة.",
  serviceImportInvalidField: "حقل غير صالح: {field}.",
  serviceImportInvalidCSV:
    "ملف CSV غير صالح. تحقق من الترويسات وعلامات الاقتباس وترميز UTF-8.",
  serviceImportTooLarge: "يجب ألا يتجاوز ملف CSV حجم \u{2066}1 MiB\u{2069}.",
  serviceImportConfirmTitle: "استيراد {count} خدمة؟",
  serviceImportConfirmDescription:
    "تُضاف الخدمات الجديدة الصالحة مخفية وتُنشأ التصنيفات والوسوم الناقصة. تُتجاوز الصفوف المكررة وغير الصالحة. تنجح الإضافات كلها معاً أو تُلغى كلها.",
  serviceImportDone: "تم استيراد {count} خدمة.",
  serviceImportChanged: "تغيّرت الإعدادات أو حدث تعارض. أعد معاينة الملف.",
  serviceImportLimit:
    "يتجاوز الاستيراد حد الخدمات أو التصنيفات أو الوسوم أو الترتيب. لم تُضف أي خدمة.",
};
export const serviceImportHi: Messages = {
  serviceImportTitle: "सेवाएँ आयात करें",
  serviceImportIntro:
    "CSV का पूर्वावलोकन करके मान्य नई सेवाएँ जोड़ें। आयातित सेवाएँ छिपी रहती हैं और किसी पते से संपर्क नहीं होता।",
  serviceImportFile: "CSV फ़ाइल",
  serviceImportHelp:
    "UTF-8 CSV, अधिकतम 1 MiB और 5000 पंक्तियाँ। आवश्यक कॉलम: name, url। वैकल्पिक: category, tags। टैग अर्धविराम से अलग करें।",
  serviceImportPreview: "आयात का पूर्वावलोकन",
  serviceImportReady: "{count} तैयार",
  serviceImportDuplicates: "{count} दोहराए URL छोड़े गए",
  serviceImportInvalid: "{count} अमान्य पंक्तियाँ छोड़ी गईं",
  serviceImportLine: "पंक्ति {line}",
  serviceImportReadyStatus: "तैयार",
  serviceImportDuplicateStatus: "दोहराया URL",
  serviceImportInvalidStatus: "अमान्य",
  serviceImportFieldCount: "कॉलम की संख्या शीर्षक से मेल नहीं खाती।",
  serviceImportInvalidField: "अमान्य फ़ील्ड: {field}।",
  serviceImportInvalidCSV:
    "अमान्य CSV। शीर्षक, उद्धरण चिह्न और UTF-8 एन्कोडिंग जाँचें।",
  serviceImportTooLarge: "CSV फ़ाइल अधिकतम 1 MiB होनी चाहिए।",
  serviceImportConfirmTitle: "{count} सेवाएँ आयात करें?",
  serviceImportConfirmDescription:
    "मान्य नई सेवाएँ छिपी हुई जोड़ी जाएँगी और अनुपस्थित श्रेणियाँ व टैग बनाए जाएँगे। दोहराई और अमान्य पंक्तियाँ छोड़ दी जाएँगी। सभी जोड़ एक साथ सफल होंगे या सभी रद्द होंगे।",
  serviceImportDone: "{count} सेवाएँ आयात की गईं।",
  serviceImportChanged:
    "कॉन्फ़िगरेशन बदल गया या टकराव हुआ। फ़ाइल का पूर्वावलोकन फिर करें।",
  serviceImportLimit:
    "आयात सेवा, श्रेणी, टैग या क्रम की सीमा से अधिक है। कोई सेवा नहीं जोड़ी गई।",
};
