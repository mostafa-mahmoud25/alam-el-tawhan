# عالم التوهان — بيت الألعاب

أربع تطبيقات صغيرة على Node، كل واحد مستقل بلينكه:

| التطبيق | المجلد | اللينك |
| --- | --- | --- |
| الهاب (صفحة الألعاب) | `hub/` | https://alam-el-tawhan.onrender.com |
| إكس أو المتطورة | `games/xo/` | https://alam-xo.onrender.com |
| السلم والتعبان | `games/snakes/` | https://alam-snakes.onrender.com |
| أتوبيس كومبليت | `games/autobus/` | https://alam-autobus.onrender.com |

اللعبتين القديمين (ضي المعرفة، معركة عالم التوهان) ليهم لينكات خارجية من الهاب.

## التشغيل محلياً

```bash
cd games/xo && npm install && npm start   # أو games/snakes أو games/autobus أو hub
```

## الاختبارات

```bash
node tests/unit.js      # منطق الألعاب والمصحح
node tests/snakes-win.js # قاعدة الفوز في السلم والتعبان (100 أو تعديها)
node tests/e2e.js       # لعب حقيقي في متصفح لكل لعبة
node tests/visual.js    # صور لكل الشاشات
```

## أتوبيس كومبليت — المصحح الذكي

بيشتغل بالمفتاح من الـ env (`AI_PROVIDER` / `AI_API_KEY` / `AI_MODEL`). من غير مفتاح
بيرجع لقواعد + قوائم كلمات ودول، فاللعبة شغالة على طول.

## النشر

`render.yaml` فيه الأربع خدمات (Blueprint واحد). أي push على `main` بيعمل deploy تلقائي.
