const numericFields = {
  MaxSize: { unit: 'px', presets: [720, 1080, 1280, 1920], digits: 0 },
  VideoBitRate: { unit: 'Mbps', presets: [2, 4, 8, 16], digits: 6 },
  MaxFps: { unit: 'fps', presets: [30, 60, 90, 120], digits: 0 },
  AudioBitRate: { unit: 'kbps', presets: [64, 96, 128, 192], digits: 3 },
  ScreenOffTimeout: { unit: 's', presets: [15, 30, 60, 300], digits: 3 },
  CameraFps: { unit: 'fps', presets: [30, 60, 120], digits: 0 }
};

export type EditorField = keyof typeof numericFields | 'VideoEncoder' | 'AudioEncoder'
  | 'CameraId' | 'CameraSize' | 'NewDisplay' | 'CodecOptions';

export function numericField(field: EditorField) {
  return field in numericFields ? numericFields[field as keyof typeof numericFields] : undefined;
}

export function displayValue(field: EditorField, value: string | number | null) {
  if (value === null || value === '' || (field === 'ScreenOffTimeout' && value === -1)) return '';
  const numeric = numericField(field);
  return numeric ? String(Number(value) / 10 ** numeric.digits) : String(value);
}

const optionCharacters = /^[a-zA-Z0-9._,:=+/@%-]+$/;

function validCodecOption(option: string) {
  const match = /^[\w.-]+(?::(int|long|float|string))?=(.*)$/.exec(option);
  if (!match) return false;
  const [, type, value = ''] = match;
  if (type === 'string') return true;
  if (type === 'float') return value !== '' && Number.isFinite(Math.fround(Number(value)));
  if (!/^[+-]?\d+$/.test(value)) return false;
  const integer = BigInt(value);
  return BigInt.asIntN(type === 'long' ? 64 : 32, integer) === integer;
}

// undefined 表示输入不合法 null 是接口中有效的自动值
export function parseField(field: EditorField, text: string) {
  const numeric = numericField(field);
  if (!text) {
    if (field === 'ScreenOffTimeout') return -1;
    return numeric && field !== 'CameraFps' ? null : '';
  }

  if (numeric) {
    if (!/^\d+(\.\d+)?$/.test(text)) return undefined;
    if (field === 'MaxFps') {
      const fps = Math.fround(Number(text));
      return Number.isFinite(fps) && fps > 0 ? Number(text) : undefined;
    }

    // 按十进制移位 避免浮点乘法使合法的 bps 或毫秒值出现小数
    const [whole = '', fraction = ''] = text.split('.');
    const decimals = fraction.replace(/0+$/, '');
    if (decimals.length > numeric.digits) return undefined;
    const value = Number(whole + decimals.padEnd(numeric.digits, '0'));
    if (value <= 0 || value > 2147483647) return undefined;
    return field === 'CameraFps' ? String(value) : value;
  }

  if (field === 'NewDisplay' || field === 'CameraSize') {
    const size = text.replace(/[×X]/g, 'x');
    const pattern = field === 'CameraSize' ? /^\d+x\d+$/ : /^(?:\d+x\d+(?:\/\d+)?|\/\d+)$/;
    if (!pattern.test(size)) return undefined;
    return size.replace(/^\//, '').split(/[x/]/).every(n => !n.startsWith('0') && Number(n) <= 2147483647)
      ? size : undefined;
  }

  if (!optionCharacters.test(text)) return undefined;
  if (field === 'CodecOptions' && !text.split(',').every(validCodecOption)) return undefined;
  return text;
}

export function compatibleEncoders(payload: unknown, type: 'video' | 'audio', codec: string) {
  const names = new Set<string>();
  if (!Array.isArray(payload)) return [];
  for (const option of payload) {
    if (option?.Type === type && option.Codec === codec && typeof option.Encoder === 'string'
      && optionCharacters.test(option.Encoder)) {
      names.add(option.Encoder);
    }
  }
  return [...names];
}
