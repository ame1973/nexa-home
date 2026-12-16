export const featureEn = {
  duplicateService: "Duplicate service",
  duplicateHint:
    "The copy is hidden and monitoring is off. Review its links before saving.",
} as const;

type FeatureMessages = Record<keyof typeof featureEn, string>;

export const featureZhHant: FeatureMessages = {
  duplicateService: "複製服務",
  duplicateHint: "複本預設隱藏且不啟用監控。儲存前請檢查連結。",
};

export const featureZhHans: FeatureMessages = {
  duplicateService: "复制服务",
  duplicateHint: "副本默认隐藏且不启用监控。保存前请检查链接。",
};

export const featureJa: FeatureMessages = {
  duplicateService: "サービスを複製",
  duplicateHint:
    "複製は非表示で監視も無効です。保存前にリンクを確認してください。",
};

export const featureKo: FeatureMessages = {
  duplicateService: "서비스 복제",
  duplicateHint:
    "복제본은 숨김 상태이며 모니터링이 꺼져 있습니다. 저장하기 전에 링크를 확인하세요.",
};

export const featureEs: FeatureMessages = {
  duplicateService: "Duplicar servicio",
  duplicateHint:
    "La copia está oculta y la monitorización desactivada. Revisa los enlaces antes de guardar.",
};

export const featureFr: FeatureMessages = {
  duplicateService: "Dupliquer le service",
  duplicateHint:
    "La copie est masquée et la surveillance désactivée. Vérifiez les liens avant de l’enregistrer.",
};

export const featureDe: FeatureMessages = {
  duplicateService: "Dienst duplizieren",
  duplicateHint:
    "Die Kopie ist verborgen und die Überwachung deaktiviert. Prüfe die Links vor dem Speichern.",
};

export const featurePtBR: FeatureMessages = {
  duplicateService: "Duplicar serviço",
  duplicateHint:
    "A cópia fica oculta e sem monitoramento. Confira os links antes de salvar.",
};

export const featureRu: FeatureMessages = {
  duplicateService: "Дублировать сервис",
  duplicateHint:
    "Копия скрыта, а мониторинг выключен. Проверьте ссылки перед сохранением.",
};

export const featureAr: FeatureMessages = {
  duplicateService: "نسخ الخدمة",
  duplicateHint: "النسخة مخفية والمراقبة متوقفة. راجع الروابط قبل الحفظ.",
};

export const featureHi: FeatureMessages = {
  duplicateService: "सेवा की प्रतिलिपि बनाएँ",
  duplicateHint:
    "प्रतिलिपि छिपी होती है और निगरानी बंद रहती है। सहेजने से पहले लिंक जाँचें।",
};
