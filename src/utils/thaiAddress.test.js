/* global describe, expect, it */
import { addressChoices } from './thaiAddress';

const data = [
  ['ชลบุรี', [['เมืองชลบุรี', [['บางปลาสร้อย', '20000'], ['มะขามหย่ง', '20000']]], ['ศรีราชา', [['สุรศักดิ์', '20110']]]]],
  ['ระยอง', [['เมืองระยอง', [['ท่าประดู่', '21000']]]]]
];

describe('addressChoices', () => {
  it('narrows districts and subdistricts by the parent pick', () => {
    const choices = addressChoices(data, 'ชลบุรี', 'ศรีราชา');
    expect(choices.PROVINCES).toEqual(['ชลบุรี', 'ระยอง']);
    expect(choices.AMPHURES).toEqual(['เมืองชลบุรี', 'ศรีราชา']);
    expect(choices.DISTRICTS).toEqual(['สุรศักดิ์']);
    expect(choices.zipOf('สุรศักดิ์')).toBe('20110');
  });

  it('returns empty lists for unknown or missing parents', () => {
    const choices = addressChoices(data, 'ไม่มี', '');
    expect(choices.AMPHURES).toEqual([]);
    expect(choices.DISTRICTS).toEqual([]);
    expect(choices.zipOf('x')).toBe('');
  });
});
