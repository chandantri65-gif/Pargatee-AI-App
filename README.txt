Pargatee AI - Android-installable web app starter

यह एक शुरुआती PWA (Progressive Web App) है। इसे HTTPS वाली वेबसाइट पर होस्ट करने के बाद Android Chrome में खोलें:
1. Chrome मेन्यू खोलें।
2. 'ऐप इंस्टॉल करें' या 'होम स्क्रीन पर जोड़ें' चुनें।
3. Pargatee AI फोन में ऐप की तरह खुलेगा।

अभी इसमें सीमित demo सवाल-जवाब हैं। यह आपके Google Colab वाले Transformers मॉडल से जुड़ा नहीं है।
मॉडल जोड़ने के लिए एक स्थायी HTTPS API/server चाहिए। Colab notebook बंद होने पर उसका runtime बंद हो सकता है, इसलिए Colab को सीधे स्थायी ऐप backend न मानें।

ज्ञान बढ़ाने के लिए app.js में knowledge ऑब्जेक्ट में नई question: answer जोड़ी जा सकती है।
