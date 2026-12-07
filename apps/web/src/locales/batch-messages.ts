export const batchEn = {
  batchSelectPage: "Select this page",
  batchSelectService: "Select {name}",
  batchSelected: "{count} selected",
  batchAction: "Batch action",
  batchShow: "Show services",
  batchHide: "Hide services",
  batchAddTag: "Add tag",
  batchRemoveTag: "Remove tag",
  batchTarget: "Target",
  batchApply: "Apply to selected",
  batchConfirmTitle: "Apply changes to selected services?",
  batchConfirmDescription:
    "This changes {count} services. Changing visibility or category can expose services on a public homepage.",
  batchDone: "Selected services updated.",
} as const;

type BatchMessages = Record<keyof typeof batchEn, string>;
export const batchZhHant: BatchMessages = {
  batchSelectPage: "選取此頁",
  batchSelectService: "選取 {name}",
  batchSelected: "已選取 {count} 項",
  batchAction: "批次操作",
  batchShow: "顯示服務",
  batchHide: "隱藏服務",
  batchAddTag: "加入標籤",
  batchRemoveTag: "移除標籤",
  batchTarget: "目標",
  batchApply: "套用至所選項目",
  batchConfirmTitle: "要變更所選服務嗎？",
  batchConfirmDescription:
    "將變更 {count} 個服務。變更可見性或分類可能使服務顯示於公開首頁。",
  batchDone: "已更新所選服務。",
};
export const batchZhHans: BatchMessages = {
  batchSelectPage: "选择此页",
  batchSelectService: "选择 {name}",
  batchSelected: "已选择 {count} 项",
  batchAction: "批量操作",
  batchShow: "显示服务",
  batchHide: "隐藏服务",
  batchAddTag: "添加标签",
  batchRemoveTag: "移除标签",
  batchTarget: "目标",
  batchApply: "应用到所选项",
  batchConfirmTitle: "更改所选服务？",
  batchConfirmDescription:
    "将更改 {count} 个服务。更改可见性或分类可能使服务显示在公开主页。",
  batchDone: "已更新所选服务。",
};
export const batchJa: BatchMessages = {
  batchSelectPage: "このページを選択",
  batchSelectService: "{name} を選択",
  batchSelected: "{count} 件選択中",
  batchAction: "一括操作",
  batchShow: "サービスを表示",
  batchHide: "サービスを非表示",
  batchAddTag: "タグを追加",
  batchRemoveTag: "タグを削除",
  batchTarget: "対象",
  batchApply: "選択項目に適用",
  batchConfirmTitle: "選択したサービスを変更しますか？",
  batchConfirmDescription:
    "{count} 件のサービスを変更します。表示設定やカテゴリを変更すると、公開ホームページに表示される場合があります。",
  batchDone: "選択したサービスを更新しました。",
};
export const batchKo: BatchMessages = {
  batchSelectPage: "이 페이지 선택",
  batchSelectService: "{name} 선택",
  batchSelected: "{count}개 선택됨",
  batchAction: "일괄 작업",
  batchShow: "서비스 표시",
  batchHide: "서비스 숨기기",
  batchAddTag: "태그 추가",
  batchRemoveTag: "태그 제거",
  batchTarget: "대상",
  batchApply: "선택 항목에 적용",
  batchConfirmTitle: "선택한 서비스를 변경하시겠습니까?",
  batchConfirmDescription:
    "서비스 {count}개가 변경됩니다. 공개 여부나 분류를 변경하면 공개 홈페이지에 서비스가 표시될 수 있습니다.",
  batchDone: "선택한 서비스를 업데이트했습니다.",
};
export const batchEs: BatchMessages = {
  batchSelectPage: "Seleccionar esta página",
  batchSelectService: "Seleccionar {name}",
  batchSelected: "{count} seleccionados",
  batchAction: "Acción por lotes",
  batchShow: "Mostrar servicios",
  batchHide: "Ocultar servicios",
  batchAddTag: "Añadir etiqueta",
  batchRemoveTag: "Quitar etiqueta",
  batchTarget: "Destino",
  batchApply: "Aplicar a la selección",
  batchConfirmTitle: "¿Aplicar cambios a los servicios seleccionados?",
  batchConfirmDescription:
    "Se modificarán {count} servicios. Cambiar la visibilidad o la categoría puede mostrarlos en la página pública.",
  batchDone: "Servicios seleccionados actualizados.",
};
export const batchFr: BatchMessages = {
  batchSelectPage: "Sélectionner cette page",
  batchSelectService: "Sélectionner {name}",
  batchSelected: "{count} sélectionnés",
  batchAction: "Action groupée",
  batchShow: "Afficher les services",
  batchHide: "Masquer les services",
  batchAddTag: "Ajouter une étiquette",
  batchRemoveTag: "Retirer une étiquette",
  batchTarget: "Cible",
  batchApply: "Appliquer à la sélection",
  batchConfirmTitle: "Modifier les services sélectionnés ?",
  batchConfirmDescription:
    "Cette action modifie {count} services. Changer la visibilité ou la catégorie peut les afficher sur la page publique.",
  batchDone: "Services sélectionnés mis à jour.",
};
export const batchDe: BatchMessages = {
  batchSelectPage: "Diese Seite auswählen",
  batchSelectService: "{name} auswählen",
  batchSelected: "{count} ausgewählt",
  batchAction: "Sammelaktion",
  batchShow: "Dienste anzeigen",
  batchHide: "Dienste ausblenden",
  batchAddTag: "Schlagwort hinzufügen",
  batchRemoveTag: "Schlagwort entfernen",
  batchTarget: "Ziel",
  batchApply: "Auf Auswahl anwenden",
  batchConfirmTitle: "Ausgewählte Dienste ändern?",
  batchConfirmDescription:
    "{count} Dienste werden geändert. Sichtbarkeit oder Kategorie können Dienste auf der öffentlichen Startseite anzeigen.",
  batchDone: "Ausgewählte Dienste aktualisiert.",
};
export const batchPtBR: BatchMessages = {
  batchSelectPage: "Selecionar esta página",
  batchSelectService: "Selecionar {name}",
  batchSelected: "{count} selecionados",
  batchAction: "Ação em lote",
  batchShow: "Mostrar serviços",
  batchHide: "Ocultar serviços",
  batchAddTag: "Adicionar etiqueta",
  batchRemoveTag: "Remover etiqueta",
  batchTarget: "Destino",
  batchApply: "Aplicar à seleção",
  batchConfirmTitle: "Alterar os serviços selecionados?",
  batchConfirmDescription:
    "Serão alterados {count} serviços. Alterar a visibilidade ou categoria pode exibi-los na página pública.",
  batchDone: "Serviços selecionados atualizados.",
};
export const batchRu: BatchMessages = {
  batchSelectPage: "Выбрать эту страницу",
  batchSelectService: "Выбрать {name}",
  batchSelected: "Выбрано: {count}",
  batchAction: "Групповое действие",
  batchShow: "Показать сервисы",
  batchHide: "Скрыть сервисы",
  batchAddTag: "Добавить метку",
  batchRemoveTag: "Удалить метку",
  batchTarget: "Назначение",
  batchApply: "Применить к выбранным",
  batchConfirmTitle: "Изменить выбранные сервисы?",
  batchConfirmDescription:
    "Будет изменено сервисов: {count}. Изменение видимости или категории может показать их на публичной странице.",
  batchDone: "Выбранные сервисы обновлены.",
};
export const batchAr: BatchMessages = {
  batchSelectPage: "تحديد هذه الصفحة",
  batchSelectService: "تحديد {name}",
  batchSelected: "المحدد: {count}",
  batchAction: "إجراء جماعي",
  batchShow: "إظهار الخدمات",
  batchHide: "إخفاء الخدمات",
  batchAddTag: "إضافة وسم",
  batchRemoveTag: "إزالة وسم",
  batchTarget: "الوجهة",
  batchApply: "تطبيق على المحدد",
  batchConfirmTitle: "تطبيق التغييرات على الخدمات المحددة؟",
  batchConfirmDescription:
    "سيتم تغيير {count} من الخدمات. قد يؤدي تغيير الظهور أو الفئة إلى إظهار الخدمات في الصفحة العامة.",
  batchDone: "تم تحديث الخدمات المحددة.",
};
export const batchHi: BatchMessages = {
  batchSelectPage: "यह पृष्ठ चुनें",
  batchSelectService: "{name} चुनें",
  batchSelected: "{count} चयनित",
  batchAction: "सामूहिक कार्रवाई",
  batchShow: "सेवाएँ दिखाएँ",
  batchHide: "सेवाएँ छिपाएँ",
  batchAddTag: "टैग जोड़ें",
  batchRemoveTag: "टैग हटाएँ",
  batchTarget: "लक्ष्य",
  batchApply: "चयन पर लागू करें",
  batchConfirmTitle: "चयनित सेवाओं को बदलें?",
  batchConfirmDescription:
    "{count} सेवाएँ बदली जाएँगी। दृश्यता या श्रेणी बदलने से सेवाएँ सार्वजनिक मुखपृष्ठ पर दिख सकती हैं।",
  batchDone: "चयनित सेवाएँ अपडेट की गईं।",
};
