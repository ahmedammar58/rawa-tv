/* ==========================================================================
   RAWA TV — i18n/ar.js
   Every user-facing string lives here (Section 3.8 of RAWA-TV.md): labels,
   buttons, errors, empty states and help. Screens and components never
   hardcode Arabic text.

   t('a.b.c') walks the tree; '{name}' placeholders are replaced from vars.
   Missing keys return the key itself so a typo is visible, never silent.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};

  var strings = {
    app: {
      name: 'ابو عمر',
      loading: 'جاري التحميل…',
      exitTitle: 'الخروج من التطبيق',
      exitText: 'هل تريد الخروج من ابو عمر؟',
      exitConfirm: 'خروج',
      bootError: 'تعذّر تشغيل التطبيق. أعد تشغيل التلفاز ثم حاول مرة أخرى.'
    },

    common: {
      ok: 'موافق',
      cancel: 'إلغاء',
      yes: 'نعم',
      no: 'لا',
      back: 'رجوع',
      close: 'إغلاق',
      retry: 'إعادة المحاولة',
      all: 'الكل',
      favorites: 'المفضلة',
      loading: 'جاري التحميل…',
      confirm: 'تأكيد',
      on: 'مفعّل',
      off: 'متوقف',
      channel: 'قناة',
      channels: 'قنوات',
      channelsCount: '{count} قناة',
      notAvailable: 'غير متاح',
      viewAll: 'عرض الكل'
    },

    nav: {
      home: 'الرئيسية',
      liveTv: 'البث المباشر',
      favorites: 'المفضلة',
      recent: 'آخر المشاهدات',
      playlists: 'قوائم التشغيل',
      search: 'البحث',
      settings: 'الإعدادات'
    },

    sidebar: {
      brand: 'ابو عمر',
      logoAlt: 'ابو عمر',
      version: 'الإصدار {version}',
      mainMenu: 'التنقل الرئيسي',
      favoritesBadge: 'المفضلة: {count}',
      recentBadge: 'آخر المشاهدات: {count}'
    },

    screens: {
      home: {
        title: 'الرئيسية',
        subtitle: 'آخر ما شاهدته، المفضلة، والتصنيفات'
      },
      liveTv: {
        title: 'البث المباشر',
        subtitle: 'اختر قناة لتشغيلها مباشرة'
      },
      favorites: {
        title: 'المفضلة',
        subtitle: 'القنوات التي أضفتها إلى المفضلة'
      },
      recent: {
        title: 'آخر المشاهدات',
        subtitle: 'آخر القنوات التي شاهدتها'
      },
      playlists: {
        title: 'قوائم التشغيل',
        subtitle: 'إضافة قوائم التشغيل وتحديثها'
      },
      search: {
        title: 'البحث',
        subtitle: 'ابحث عن قناة بالاسم'
      },
      settings: {
        title: 'الإعدادات',
        subtitle: 'التفضيلات ومعلومات التطبيق'
      }
    },

    home: {
      lastWatched: 'آخر قناة شاهدتها',
      resume: 'متابعة المشاهدة',
      startWatching: 'ابدأ المشاهدة',
      noLast: 'لم تشاهد أي قناة بعد',
      noLastHint: 'افتح البث المباشر واختر قناة للبدء.',
      favorites: 'المفضلة',
      recent: 'آخر المشاهدات',
      categories: 'التصنيفات',
      playlists: 'قوائم التشغيل',
      manage: 'إدارة',
      emptyFavorites: 'لا توجد قنوات في المفضلة بعد',
      emptyRecent: 'لا توجد قنوات في آخر المشاهدات',
      noPlaylists: 'لا توجد قوائم تشغيل',
      addFirstPlaylist: 'أضف قائمة تشغيل للبدء'
    },

    liveTv: {
      categories: 'التصنيفات',
      channels: 'القنوات',
      preview: 'المعاينة',
      previewIdle: 'اختر قناة لعرض معلوماتها هنا',
      previewNotice: 'اضغط OK على قناة لتشغيلها في المعاينة',
      fullscreenHint: 'اضغط OK مرة أخرى لملء الشاشة',
      addFavorite: 'أضف إلى المفضلة',
      removeFavorite: 'إزالة من المفضلة',
      emptyCategory: 'لا توجد قنوات في هذا التصنيف',
      emptyAll: 'لا توجد قنوات بعد. أضف قائمة تشغيل من شاشة قوائم التشغيل.',
      selected: 'القناة المحددة'
    },

    favorites: {
      emptyTitle: 'لا توجد قنوات في المفضلة',
      emptyText: 'أضف قنوات من شاشة البث المباشر لتظهر هنا.',
      remove: 'إزالة',
      removed: 'أُزيلت القناة من المفضلة',
      added: 'أُضيفت القناة إلى المفضلة',
      removeConfirmTitle: 'إزالة من المفضلة',
      removeConfirmText: 'هل تريد إزالة «{name}» من المفضلة؟'
    },

    recent: {
      emptyTitle: 'لا توجد قنوات في آخر المشاهدات',
      emptyText: 'كل قناة تشاهدها تُضاف إلى هذه القائمة.',
      clear: 'مسح السجل',
      clearTitle: 'مسح آخر المشاهدات',
      clearText: 'هل تريد مسح قائمة آخر المشاهدات بالكامل؟',
      cleared: 'تم مسح آخر المشاهدات',
      watched: 'شوهدت {when}'
    },

    playlists: {
      add: 'إضافة قائمة تشغيل',
      importFile: 'استيراد ملف M3U',
      emptyTitle: 'لا توجد قوائم تشغيل',
      emptyText: 'أضف قائمة تشغيل بصيغة M3U لتظهر القنوات.',
      actionsTitle: 'خيارات قائمة التشغيل',
      actionsHint: 'اختر ما تريد تنفيذه على «{name}».',
      rename: 'إعادة التسمية',
      refresh: 'تحديث',
      delete: 'حذف',
      deleteTitle: 'حذف قائمة التشغيل',
      deleteText: 'هل تريد حذف «{name}»؟ ستُحذف قنواتها أيضًا.',
      deleted: 'تم حذف قائمة التشغيل',
      renamed: 'تمت إعادة التسمية',
      nameTitle: 'اسم قائمة التشغيل',
      nameHint: 'اكتب اسمًا واضحًا يسهل التعرف عليه.',
      urlTitle: 'رابط قائمة التشغيل',
      urlHint: 'أدخل رابط M3U يبدأ بـ http أو https.',
      addSuccess: 'أُضيفت القائمة: {name}',
      pendingNote: 'بانتظار بدء التحميل',
      statusReady: 'جاهزة',
      statusFailed: 'تعذّر التحميل',
      statusPending: 'بانتظار التحميل',
      statusLoading: 'جاري التحميل…',
      downloading: 'جاري تحميل قائمة التشغيل: {name}',
      parsing: 'جاري تحليل قائمة التشغيل: {name}',
      skipped: '{count} سطرًا غير صالح',
      lastUpdated: 'آخر تحديث: {time}',
      neverUpdated: 'لم تُحدَّث بعد'
    },

    search: {
      field: 'حقل البحث',
      placeholder: 'اكتب اسم القناة',
      hint: 'اضغط OK لفتح لوحة الكتابة',
      edit: 'تعديل البحث',
      clear: 'مسح البحث',
      emptyQueryTitle: 'ابحث عن قناة',
      emptyQueryText: 'اكتب حرفين على الأقل للبحث في كل القنوات.',
      noResultsTitle: 'لا توجد نتائج',
      noResultsText: 'لا توجد قناة تطابق «{query}».',
      resultsCount: '{count} نتيجة',
      keyboardTitle: 'البحث عن قناة'
    },

    settings: {
      playback: 'التشغيل',
      interface: 'الواجهة',
      info: 'معلومات التطبيق',
      resetSection: 'إعادة الضبط',
      autoPlay: 'استئناف آخر قناة عند البدء',
      autoPlayHint: 'يفتح التطبيق آخر قناة شاهدتها مباشرة.',
      overlayDelay: 'مدة إظهار شريط المعلومات',
      overlayDelayHint: 'بعد هذه المدة يختفي الشريط تلقائيًا.',
      reconnect: 'محاولات إعادة الاتصال',
      reconnectHint: 'عدد المحاولات قبل إظهار رسالة الخطأ.',
      fontSize: 'حجم الخط',
      fontSizeHint: 'كبّر الخط إذا كانت القراءة صعبة من مسافة بعيدة.',
      fontSize1: 'عادي',
      fontSize2: 'كبير',
      fontSize3: 'أكبر',
      delay3: '3 ثوانٍ',
      delay5: '5 ثوانٍ',
      delay8: '8 ثوانٍ',
      delayNever: 'لا يختفي',
      attempts: '{count} محاولة',
      managePlaylists: 'إدارة قوائم التشغيل',
      version: 'الإصدار',
      builtFor: 'مصمم لتلفاز Samsung UA43N5300',
      reset: 'استعادة الإعدادات الافتراضية',
      resetTitle: 'استعادة الإعدادات الافتراضية',
      resetText: 'ستُعاد كل الإعدادات إلى قيمها الأصلية. هل تريد المتابعة؟',
      resetDone: 'تمت استعادة الإعدادات الافتراضية',
      changed: 'تم التغيير'
    },

    dialog: {
      closeLabel: 'إغلاق النافذة'
    },

    keyboard: {
      title: 'لوحة الكتابة',      modeAr: 'عربي',
      modeEn: 'English',
      modeNum: '123',
      space: 'مسافة',
      backspace: 'حذف',
      clear: 'مسح الكل',
      done: 'تم',
      cancel: 'إلغاء',
      shift: 'أحرف كبيرة',
      urlPrefix: 'https://',
      placeholder: 'اكتب هنا…'
    },

    player: {
      live: 'مباشر',
      buffering: 'جارٍ التحميل…',
      paused: 'متوقفة',
      reconnect: 'جارٍ إعادة الاتصال…',
      reconnectAttempt: 'جارٍ إعادة الاتصال… ({attempt} من {max})',
      reconnectHint: 'سيُعاد التشغيل تلقائيًا عند عودة الاتصال',
      errorHint: 'اضغط OK لقائمة القنوات واختر قناة أخرى',
      ended: 'انتهى البث',
      channelNumber: 'قناة {number}',
      switchHint: 'OK لقائمة القنوات • CH+ / CH− أو ▲/▼ لتغيير القناة',
      controls: 'أدوات التشغيل',
      channelList: 'قائمة القنوات',
      play: 'تشغيل',
      pause: 'إيقاف مؤقت',
      mute: 'كتم الصوت',
      unmute: 'تشغيل الصوت',
      autoplayMuted: 'منع المتصفح تشغيل الصوت تلقائيًا. اضغط على زر «تشغيل الصوت» لتفعيله.',
      exitFullscreen: 'الخروج من ملء الشاشة'
    },

    time: {
      today: 'اليوم',
      yesterday: 'أمس',
      at: '{when} {time}'
    },

    errors: {
      invalidUrl: 'الرابط غير صالح، تأكد من كتابته بشكل صحيح',
      downloadFailed: 'تعذّر تحميل قائمة التشغيل، تحقق من الرابط أو الاتصال',
      emptyPlaylist: 'قائمة التشغيل لا تحتوي على قنوات',
      unsupportedStream: 'هذه القناة بصيغة غير مدعومة على هذا التلفاز',
      networkLost: 'انقطع الاتصال بالإنترنت، جارٍ إعادة المحاولة…',
      timeout: 'استغرق الاتصال وقتًا طويلًا، حاول مرة أخرى',
      channelUnavailable: 'القناة غير متاحة حاليًا',
      playerFailed: 'تعذّر تشغيل القناة',
      playerUnavailable: 'خدمة تشغيل الفيديو غير متاحة على هذا التلفاز',
      screenFailed: 'تعذّر عرض هذه الشاشة',
      saveFailed: 'تعذّر حفظ التغييرات',
      storageTrimmed: 'تم حفظ البيانات الأساسية فقط لأن مساحة التخزين ممتلئة',
      storageUnavailable: 'تعذّر الوصول إلى مساحة التخزين، لن تُحفظ بياناتك بعد إغلاق التطبيق',
      dataCorrupt: 'تعذّر قراءة بعض البيانات المحفوظة، وتمت استعادة القيم الافتراضية',
      loadFailed: 'تعذّر تحميل البيانات',
      nameEmpty: 'اكتب اسمًا لقائمة التشغيل',
      urlEmpty: 'أدخل رابط قائمة التشغيل',
      downloadInterrupted: 'توقفت عملية تحميل قائمة التشغيل قبل اكتمالها',
      playlistTooLarge: 'قائمة التشغيل كبيرة جدًا ولا يمكن حفظها على هذا التلفاز',
      localPlaylistRefresh: 'هذه القائمة مستوردة من ملف محلي، أعد استيراد الملف لتحديثها'
    }
  };

  /** Resolve a dotted path inside the strings tree. */
  function lookup(key) {
    var parts = String(key).split('.');
    var node = strings;
    var index;
    for (index = 0; index < parts.length; index++) {
      if (!node || typeof node !== 'object') {
        return null;
      }
      node = node[parts[index]];
    }
    return typeof node === 'string' ? node : null;
  }

  /**
   * Translate a key.
   * @param {string} key Dotted key, e.g. 'nav.home'.
   * @param {Object} vars Optional replacement values for {name} tokens.
   */
  function t(key, vars) {
    var text = lookup(key);
    if (text === null) {
      return String(key);
    }
    if (vars) {
      text = text.replace(/\{([a-zA-Z0-9_]+)\}/g, function (match, name) {
        var value = vars[name];
        return (value === undefined || value === null) ? '' : String(value);
      });
    }
    return text;
  }

  function pad2(value) {
    return value < 10 ? '0' + value : String(value);
  }

  /**
   * Format "when" text for recent/favourites timestamps using a fixed,
   * unambiguous form (Today 21:45 / أمس 09:10 / 12/03 18:00) instead of
   * Arabic plural rules, which read badly when generated mechanically.
   */
  function formatWhen(timestamp) {
    var value = Number(timestamp);
    var date;
    var now = new Date();
    var todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    var dayMs = 86400000;
    var clock;
    var day;
    var month;

    if (!value || isNaN(value)) {
      return '';
    }
    date = new Date(value);
    clock = pad2(date.getHours()) + ':' + pad2(date.getMinutes());

    if (value >= todayStart) {
      return t('time.at', { when: t('time.today'), time: clock });
    }
    if (value >= todayStart - dayMs) {
      return t('time.at', { when: t('time.yesterday'), time: clock });
    }
    day = pad2(date.getDate());
    month = pad2(date.getMonth() + 1);
    return t('time.at', { when: day + '/' + month, time: clock });
  }

  RAWA.i18n = {
    lang: 'ar',
    direction: 'rtl',
    strings: strings,
    t: t,
    formatWhen: formatWhen,
    has: function (key) {
      return lookup(key) !== null;
    }
  };
}(window));
