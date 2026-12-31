// Name: Text to Speech +
// ID: ttsplus
// Description: a better version of the normal scratch text to speech
// By: qwertty12345678
(function(Scratch) {
  'use strict';
  if (!Scratch.extensions.unsandboxed) {
    throw new Error('This extension must be run unsandboxed!');
  }
  const svgNs = 'http://' + ['www', 'w3', 'org'].join('.') + '/2000/svg';
  const svgXml = [
    '<svg xmlns="' + svgNs + '" viewBox="0 0 100 120">',
    '<path d="M2 56h12c3 0 6-2 9-6l6-8c3-4 8-3 8 2v44c0 5-5 6-8 2l-6-8c-3-4-6-6-9-6H2c-2 0-2-2-2-4V60c0-2 0-4 2-4z" fill="#474747"/>',
    '<path d="M62 2C46 2 37 12 37 25c0 8 4 15 11 20l-4 13 15-7c3 1 6 1 9 1 18 0 32-11 32-27S80 2 62 2z" fill="#05A87D"/>',
    '<circle cx="77" cy="94" r="19" fill="#05A87D" stroke="#ffffff" stroke-width="3"/>',
    '<path d="M77 84v20M67 94h20" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>',
    '</svg>'
  ].join('');
  const ICON_URI = 'data:image/svg+xml;utf8,' + encodeURIComponent(svgXml);
  class AdvancedTTS {
    constructor() {
      this.audioCtx = null;
      this.currentVoice = 'og|en-US|male';
      this.currentLanguage = 'en';
      this.currentTone = 'neutral';
      this.volume = 100;      // 0 to 500 (%)
      this.muffle = 0;        // 0 to 100
      this.deepFry = 0;       // 0 to 100
      this.pitch = 1.0;       // 0.25 to 4.0
      this.echo = 0;          // 0 to 100
      this.currentSource = null;
      this.stopTimer = null;
    }
    initAudio() {
      if (!this.audioCtx) {
        this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
    }
    getInfo() {
      return {
        id: 'ttsplus',
        name: 'Text to Speech +',
        color1: '#0FBD8C',
        color2: '#0DA57A',
        color3: '#0B8E69',
        menuIconURI: ICON_URI,
        blockIconURI: ICON_URI,
        blocks: [
          {
            opcode: 'speak',
            blockType: Scratch.BlockType.COMMAND,
            text: 'speak [TEXT]',
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: 'hello, I am me'
              }
            }
          },
          {
            opcode: 'speakForSeconds',
            blockType: Scratch.BlockType.COMMAND,
            text: 'speak [TEXT] for [SECONDS] seconds',
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: 'I am not going to be able to finish this sentence'
              },
              SECONDS: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1
              }
            }
          },
          {
            opcode: 'setVoice',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set voice to [VOICE]',
            arguments: {
              VOICE: {
                type: Scratch.ArgumentType.STRING,
                menu: 'VOICES'
              }
            }
          },
          {
            opcode: 'setLanguage',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set language to [LANGUAGE]',
            arguments: {
              LANGUAGE: {
                type: Scratch.ArgumentType.STRING,
                menu: 'LANGUAGES'
              }
            }
          },
          {
            opcode: 'setTone',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set tone to [TONE]',
            arguments: {
              TONE: {
                type: Scratch.ArgumentType.STRING,
                menu: 'TONES',
                defaultValue: 'angry'
              }
            }
          },
          '---',
          {
            opcode: 'modVolume',
            blockType: Scratch.BlockType.COMMAND,
            text: '[MODE] volume [BY_TO] [VALUE]',
            arguments: {
              MODE: {
                type: Scratch.ArgumentType.STRING,
                menu: 'SET_CHANGE',
                defaultValue: 'set'
              },
              BY_TO: {
                type: Scratch.ArgumentType.STRING,
                menu: 'BY_TO',
                defaultValue: 'to'
              },
              VALUE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 100
              }
            }
          },
          {
            opcode: 'modMuffle',
            blockType: Scratch.BlockType.COMMAND,
            text: '[MODE] muffle [BY_TO] [VALUE]',
            arguments: {
              MODE: {
                type: Scratch.ArgumentType.STRING,
                menu: 'SET_CHANGE',
                defaultValue: 'set'
              },
              BY_TO: {
                type: Scratch.ArgumentType.STRING,
                menu: 'BY_TO',
                defaultValue: 'to'
              },
              VALUE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 50
              }
            }
          },
          {
            opcode: 'modDeepFry',
            blockType: Scratch.BlockType.COMMAND,
            text: '[MODE] deep fry [BY_TO] [VALUE]',
            arguments: {
              MODE: {
                type: Scratch.ArgumentType.STRING,
                menu: 'SET_CHANGE',
                defaultValue: 'set'
              },
              BY_TO: {
                type: Scratch.ArgumentType.STRING,
                menu: 'BY_TO',
                defaultValue: 'to'
              },
              VALUE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 25
              }
            }
          },
          {
            opcode: 'modPitch',
            blockType: Scratch.BlockType.COMMAND,
            text: '[MODE] pitch/speed [BY_TO] [VALUE]',
            arguments: {
              MODE: {
                type: Scratch.ArgumentType.STRING,
                menu: 'SET_CHANGE',
                defaultValue: 'set'
              },
              BY_TO: {
                type: Scratch.ArgumentType.STRING,
                menu: 'BY_TO',
                defaultValue: 'to'
              },
              VALUE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1.0
              }
            }
          },
          {
            opcode: 'modEcho',
            blockType: Scratch.BlockType.COMMAND,
            text: '[MODE] echo [BY_TO] [VALUE]',
            arguments: {
              MODE: {
                type: Scratch.ArgumentType.STRING,
                menu: 'SET_CHANGE',
                defaultValue: 'set'
              },
              BY_TO: {
                type: Scratch.ArgumentType.STRING,
                menu: 'BY_TO',
                defaultValue: 'to'
              },
              VALUE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 25
              }
            }
          },
          {
            opcode: 'resetEffects',
            blockType: Scratch.BlockType.COMMAND,
            text: 'clear sound effects'
          },
          '---',
          {
            opcode: 'stopAll',
            blockType: Scratch.BlockType.COMMAND,
            text: 'stop speaking'
          }
        ],
        menus: {
          SET_CHANGE: {
            acceptReporters: false,
            items: ['set', 'change']
          },
          BY_TO: {
            acceptReporters: false,
            items: ['to', 'by']
          },
          TONES: {
            acceptReporters: true,
            items: [
              { text: 'neutral', value: 'neutral' },
              { text: 'angry', value: 'angry' },
              { text: 'yelling', value: 'yelling' },
              { text: 'happy', value: 'happy' },
              { text: 'sad', value: 'sad' },
              { text: 'evil', value: 'evil' },
              { text: 'scared', value: 'scared' },
              { text: 'whisper', value: 'whisper' },
              { text: 'dramatic', value: 'dramatic' },
              { text: 'robotic', value: 'robotic' }
            ]
          },
          VOICES: {
            acceptReporters: true,
            items: 'getVoiceMenu'
          },
          LANGUAGES: {
            acceptReporters: true,
            items: 'getLanguageMenu'
          }
        }
      };
    }
    getVoiceMenu() {
      return [
        { text: 'US Male (Matthew)', value: 'og|en-US|male' },
        { text: 'US Female (Joanna)', value: 'og|en-US|female' },
        { text: 'UK Male (Brian)', value: 'og|en-GB|male' },
        { text: 'UK Female (Amy)', value: 'og|en-GB|female' },
        { text: 'Australian Male (Russell)', value: 'og|en-AU|male' },
        { text: 'Australian Female (Nicole)', value: 'og|en-AU|female' },
        { text: 'Indian Female (Aditi)', value: 'og|en-IN|female' },
        { text: 'Japanese Male (Takumi)', value: 'og|ja-JP|male' },
        { text: 'Japanese Female (Mizuki)', value: 'og|ja-JP|female' },
        { text: 'French Male (Mathieu)', value: 'og|fr-FR|male' },
        { text: 'French Female (Celine)', value: 'og|fr-FR|female' },
        { text: 'German Male (Hans)', value: 'og|de-DE|male' },
        { text: 'German Female (Marlene)', value: 'og|de-DE|female' },
        { text: 'Spanish Male (Enrique)', value: 'og|es-ES|male' },
        { text: 'Spanish Female (Conchita)', value: 'og|es-ES|female' },
        { text: 'Russian Male (Maxim)', value: 'og|ru-RU|male' },
        { text: 'Russian Female (Tatyana)', value: 'og|ru-RU|female' },
        { text: 'Korean Female (Seoyeon)', value: 'og|ko-KR|female' },
        { text: 'Italian Male (Giorgio)', value: 'og|it-IT|male' },
        { text: 'Portuguese Male (Ricardo)', value: 'og|pt-BR|male' },
        { text: 'Character: Tenor (Uses Language)', value: 'fx|male|1.0|none' },
{ text: 'Character: Alto (Uses Language)', value: 'fx|female|1.0|none' },
{ text: 'Character: Squeak (High)', value: 'fx|female|1.35|bright' },
{ text: 'Character: Giant (Deep)', value: 'fx|male|0.72|deep' },
{ text: 'Character: Kitten (Meow)', value: 'fx|female|1.25|kitten' },
{ text: 'Extra: Chipmunk', value: 'fx|female|1.6|bright' },
{ text: 'Extra: Demon / Monster', value: 'fx|male|0.55|deep' },
{ text: 'Extra: Radio / Walkie-Talkie', value: 'fx|male|1.0|radio' },
{ text: 'Extra: Telephone', value: 'fx|female|1.0|phone' },
{ text: 'Extra: Underwater / Muffled', value: 'fx|male|0.9|muffled' }
];
}
getLanguageMenu() {
return [
{ text: 'Arabic', value: 'ar' },
{ text: 'Chinese (Mandarin)', value: 'zh-CN' },
{ text: 'Danish', value: 'da' },
{ text: 'Dutch', value: 'nl' },
{ text: 'English (US)', value: 'en' },
{ text: 'English (UK)', value: 'en-GB' },
{ text: 'French', value: 'fr' },
{ text: 'German', value: 'de' },
{ text: 'Hindi', value: 'hi' },
{ text: 'Icelandic', value: 'is' },
{ text: 'Italian', value: 'it' },
{ text: 'Japanese', value: 'ja' },
{ text: 'Korean', value: 'ko' },
{ text: 'Norwegian', value: 'nb' },
{ text: 'Polish', value: 'pl' },
{ text: 'Portuguese (Brazilian)', value: 'pt-BR' },
{ text: 'Portuguese (European)', value: 'pt' },
{ text: 'Romanian', value: 'ro' },
{ text: 'Russian', value: 'ru' },
{ text: 'Spanish (European)', value: 'es' },
{ text: 'Spanish (Latin American)', value: 'es-419' },
{ text: 'Swedish', value: 'sv' },
{ text: 'Turkish', value: 'tr' },
{ text: 'Welsh', value: 'cy' }
];
}
setVoice(args) {
this.currentVoice = args.VOICE;
}
setLanguage(args) {
this.currentLanguage = args.LANGUAGE;
}
setTone(args) {
this.currentTone = String(args.TONE || 'neutral').toLowerCase();
}
_applyMod(current, mode, byTo, val, min, max) {
const num = Number(val) || 0;
const isChange = mode === 'change' || byTo === 'by';
const next = isChange ? current + num : num;
return Math.max(min, Math.min(max, next));
}
modVolume(args) {
this.volume = this._applyMod(this.volume, args.MODE, args.BY_TO, args.VALUE, 0, 500);
}
modMuffle(args) {
this.muffle = this._applyMod(this.muffle, args.MODE, args.BY_TO, args.VALUE, 0, 100);
}
modDeepFry(args) {
this.deepFry = this._applyMod(this.deepFry, args.MODE, args.BY_TO, args.VALUE, 0, 100);
}
modPitch(args) {
this.pitch = this._applyMod(this.pitch, args.MODE, args.BY_TO, args.VALUE, 0.25, 4.0);
}
modEcho(args) {
this.echo = this._applyMod(this.echo, args.MODE, args.BY_TO, args.VALUE, 0, 100);
}
resetEffects() {
this.currentTone = 'neutral';
this.volume = 100;
this.muffle = 0;
this.deepFry = 0;
this.pitch = 1.0;
this.echo = 0;
}
stopAll() {
if (this.stopTimer) {
clearTimeout(this.stopTimer);
this.stopTimer = null;
}
if (this.currentSource) {
try {
this.currentSource.stop();
} catch (e) {}
this.currentSource = null;
}
if (window.speechSynthesis) {
window.speechSynthesis.cancel();
}
}
makeDistortionCurve(amount) {
const k = Math.max(1, Number(amount) || 50);
const n_samples = 44100;
const curve = new Float32Array(n_samples);
const deg = Math.PI / 180;
for (let i = 0; i < n_samples; ++i) {
const x = (i * 2) / n_samples - 1;
curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
}
return curve;
}
speak(args) {
return this._playSpeech(String(args.TEXT), null);
}
speakForSeconds(args) {
const duration = Math.max(0, Number(args.SECONDS));
if (duration <= 0) return;
return this._playSpeech(String(args.TEXT), duration);
}
_getToneProfile() {
switch (this.currentTone) {
case 'angry':
return { pitchMult: 0.92, gainMult: 1.35, lowGain: 6, highGain: 5, grit: 18, echoAdd: 0, textMode: 'exclaim' };
case 'yelling':
return { pitchMult: 1.08, gainMult: 1.75, lowGain: 4, highGain: 9, grit: 30, echoAdd: 0.12, textMode: 'exclaim' };
case 'happy':
return { pitchMult: 1.14, gainMult: 1.1, lowGain: 0, highGain: 6, grit: 0, echoAdd: 0, textMode: 'exclaim' };
case 'sad':
return { pitchMult: 0.84, gainMult: 0.8, lowGain: 3, highGain: -6, grit: 0, echoAdd: 0.08, textMode: 'slow' };
case 'evil':
return { pitchMult: 0.72, gainMult: 1.25, lowGain: 10, highGain: -3, grit: 22, echoAdd: 0.25, textMode: 'slow' };
case 'scared':
return { pitchMult: 1.22, gainMult: 0.9, lowGain: -4, highGain: 4, grit: 0, echoAdd: 0, textMode: 'stutter' };
case 'whisper':
return { pitchMult: 0.96, gainMult: 0.45, lowGain: -14, highGain: 10, grit: 8, echoAdd: 0, textMode: 'slow' };
case 'dramatic':
return { pitchMult: 0.86, gainMult: 1.2, lowGain: 7, highGain: 3, grit: 5, echoAdd: 0.3, textMode: 'slow' };
case 'robotic':
return { pitchMult: 1.0, gainMult: 1.1, lowGain: -3, highGain: 6, grit: 45, echoAdd: 0.15, textMode: 'none' };
default:
return { pitchMult: 1.0, gainMult: 1.0, lowGain: 0, highGain: 0, grit: 0, echoAdd: 0, textMode: 'none' };
}
}
async _playSpeech(text, maxSeconds) {
text = text.trim();
if (!text) return;
this.stopAll();
this.initAudio();
let locale = this.currentLanguage || 'en';
let gender = 'male';
let voicePitch = 1.0;
let preset = 'none';
const parts = String(this.currentVoice).split('|');
const voiceType = parts.shift();
if (voiceType === 'og') {
locale = parts.shift() || 'en-US';
gender = parts.shift() === 'female' ? 'female' : 'male';
} else if (voiceType === 'fx') {
gender = parts.shift() === 'female' ? 'female' : 'male';
voicePitch = parseFloat(parts.shift()) || 1.0;
preset = parts.shift() || 'none';
}
const tone = this._getToneProfile();
let spokenText = text;
if (preset === 'kitten') {
const wordCount = Math.max(1, text.split(/\s+/).length);
spokenText = Array(wordCount).fill('meow').join(' ');
} else if (tone.textMode === 'exclaim') {
spokenText = spokenText.replace(/[.!?]+$/, '') + '!';
} else if (tone.textMode === 'slow') {
spokenText = spokenText.replace(/,\s*/g, '... ').replace(/\s+/g, ', ');
} else if (tone.textMode === 'stutter') {
const words = spokenText.split(/\s+/);
const firstWord = words.shift();
if (firstWord && firstWord.length > 1) {
words.unshift(firstWord.slice(0, 2) + '-' + firstWord);
} else if (firstWord) {
words.unshift(firstWord);
}
spokenText = words.join('... ');
}
const encodedText = encodeURIComponent(spokenText);
const host = ['synthesis-service', 'scratch', 'mit', 'edu'].join('.');
const url = 'https://' + host + '/synth?locale=' + encodeURIComponent(locale) + '&gender=' + encodeURIComponent(gender) + '&text=' + encodedText;
try {
const response = await fetch(url);
if (!response.ok) throw new Error('Scratch TTS HTTP ' + response.status);
const arrayBuffer = await response.arrayBuffer();
const audioBuffer = await this.audioCtx.decodeAudioData(arrayBuffer);
const source = this.audioCtx.createBufferSource();
source.buffer = audioBuffer;
source.playbackRate.value = Math.max(0.25, Math.min(4.0, this.pitch * voicePitch * tone.pitchMult));
let lastNode = source;
if (preset === 'radio' || preset === 'phone') {
const bandpass = this.audioCtx.createBiquadFilter();
bandpass.type = 'bandpass';
bandpass.frequency.value = preset === 'radio' ? 1400 : 1800;
bandpass.Q.value = preset === 'radio' ? 1.8 : 2.5;
lastNode.connect(bandpass);
lastNode = bandpass;
} else if (preset === 'muffled') {
const lowpass = this.audioCtx.createBiquadFilter();
lowpass.type = 'lowpass';
lowpass.frequency.value = 450;
lastNode.connect(lowpass);
lastNode = lowpass;
} else if (preset === 'deep') {
const lowBoost = this.audioCtx.createBiquadFilter();
lowBoost.type = 'lowshelf';
lowBoost.frequency.value = 200;
lowBoost.gain.value = 10;
lastNode.connect(lowBoost);
lastNode = lowBoost;
} else if (preset === 'bright') {
const highBoost = this.audioCtx.createBiquadFilter();
highBoost.type = 'highshelf';
highBoost.frequency.value = 2500;
highBoost.gain.value = 8;
lastNode.connect(highBoost);
lastNode = highBoost;
}
if (tone.lowGain !== 0) {
const toneLow = this.audioCtx.createBiquadFilter();
toneLow.type = 'lowshelf';
toneLow.frequency.value = 220;
toneLow.gain.value = tone.lowGain;
lastNode.connect(toneLow);
lastNode = toneLow;
}
if (tone.highGain !== 0) {
const toneHigh = this.audioCtx.createBiquadFilter();
toneHigh.type = 'highshelf';
toneHigh.frequency.value = 2600;
toneHigh.gain.value = tone.highGain;
lastNode.connect(toneHigh);
lastNode = toneHigh;
}
if (this.muffle > 0) {
const muffleFilter = this.audioCtx.createBiquadFilter();
muffleFilter.type = 'lowpass';
const minFreq = 180;
const maxFreq = 8000;
muffleFilter.frequency.value = maxFreq * Math.pow(minFreq / maxFreq, this.muffle / 100);
muffleFilter.Q.value = 1.0;
lastNode.connect(muffleFilter);
lastNode = muffleFilter;
}
if (this.deepFry > 0) {
const bassFilter = this.audioCtx.createBiquadFilter();
bassFilter.type = 'lowshelf';
bassFilter.frequency.value = 160;
bassFilter.gain.value = this.deepFry * 0.4;
lastNode.connect(bassFilter);
lastNode = bassFilter;
}
const totalDist = (this.deepFry > 0 ? this.deepFry * 4 : 0) + (preset === 'radio' ? 35 : 0) + tone.grit;
if (totalDist > 0) {
const shaper = this.audioCtx.createWaveShaper();
shaper.curve = this.makeDistortionCurve(totalDist);
shaper.oversample = '4x';
lastNode.connect(shaper);
lastNode = shaper;
}
const masterGain = this.audioCtx.createGain();
masterGain.gain.value = (this.volume / 100) * tone.gainMult;
lastNode.connect(masterGain);
masterGain.connect(this.audioCtx.destination);
const reverbAmount = Math.min(1, (this.echo / 100) + tone.echoAdd);
if (reverbAmount > 0) {
const delay = this.audioCtx.createDelay();
delay.delayTime.value = this.currentTone === 'robotic' ? 0.035 : 0.25;
const feedback = this.audioCtx.createGain();
feedback.gain.value = this.currentTone === 'robotic' ? 0.72 : reverbAmount * 0.6;
const wetGain = this.audioCtx.createGain();
wetGain.gain.value = reverbAmount;
lastNode.connect(delay);
delay.connect(feedback);
feedback.connect(delay);
delay.connect(wetGain);
wetGain.connect(masterGain);
}
this.currentSource = source;
return new Promise((resolve) => {
const finish = () => {
if (this.stopTimer) clearTimeout(this.stopTimer);
try {
source.stop();
} catch (e) {}
this.currentSource = null;
resolve();
};
source.onended = finish;
if (maxSeconds !== null) {
this.stopTimer = setTimeout(finish, maxSeconds * 1000);
}
source.start(0);
});
} catch (err) {
console.error('Scratch TTS Error:', err);
}
}
}
Scratch.extensions.register(new AdvancedTTS());
})(Scratch);