import { describe, expect, it } from 'vitest';
import { matchWakeWord } from '../modules/home-controls/wakeWord.js';

describe('Jack wake word', () => {
  it.each([
    ['Hello Jack', ''],
    ['hello jack bật đèn phòng ngủ', 'bat den phong ngu'],
    ['Hello dép Tắt Đèn', 'tat den'],
    ['Hello Giắc mở cửa sổ', 'mo cua so'],
    ['alo dắc bật quạt', 'bat quat'],
    ['ừ hello jack tắt quạt', 'tat quat'],
    ['Jack', ''],
    ['Hello Jex', '']
  ])('nhận "%s"', (text, rest) => {
    expect(matchWakeWord(text)).toBe(rest);
  });

  it.each(['đẹp quá', 'chắc chắn rồi', 'bật đèn phòng ngủ', 'jacket'])('bỏ qua "%s"', (text) => {
    expect(matchWakeWord(text)).toBeNull();
  });
});
