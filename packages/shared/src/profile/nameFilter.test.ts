import { expect, test } from 'vitest';
import { isOffensive } from './nameFilter.ts';
import { randomNickname } from './nickname.ts';

const both = (name: string) => {
  const answer = isOffensive(name.normalize('NFC'));
  expect(isOffensive(name.normalize('NFD')), name).toBe(answer);
  return answer;
};

test('harmless names that look like bad words are welcome', () => {
  const fine = ['Lớn', 'Các', 'Đủ', 'Du', 'Ít', 'Bình', 'Đức', 'Phúc', 'Dung', 'Dũng', 'Lon Ton', 'Cu Tí', 'Bưởi', 'Buổi Sáng', 'Đĩa Bay', 'Đi Chơi', 'Mẹ Bé Na', 'Chó Con', 'Đậu', 'Cát', 'Cắc Kè', 'Đít Chai'];
  fine.push('Scunthorpe', 'Essex', 'Badminton', 'Niger', 'Modern', 'Minh 2015', 'An 1', 'Bé Na 05', 'A.B.C', 'T-Rex', 'Nguyễn Thị Ẵm', 'Hà Nội', 'Лена');
  for (const name of fine) expect(both(name), name).toBe(false);
});

test('all random names are fine', () => {
  for (let i = 0; i < 3000; i++) {
    const name = randomNickname(Math.random);
    expect(isOffensive(name), name).toBe(false);
  }
});

test('bad words are found in every disguise', () => {
  const bad = ['lồn', 'Con Cặc', 'ĐỊT', 'địtttt', 'đ.ị.t', 'đ ị t', 'l-ồn', 'lồ.n', 'lồn123', '1ồn', 'đ1t', 'vcl', 'V.C.L', 'dit me', 'ditme', 'Dit  Me 99', 'mẹ mày', 'đĩ_nhỏ'];
  bad.push('fuck', 'Fuuuck', 'motherfucker', 'f u c k', 'fu ck', 'FUCK1', 'fuсk', 'ｆｕｃｋ', 'sh1t', '5ex', 'c0ck', 'b1tch', 'n1gger', 'Hitler88');
  for (const name of bad) expect(both(name), name).toBe(true);
});

test('nobody pretends to run the game', () => {
  for (const name of ['admin', 'Admin 1', 'ADMIN', 'Adm1n', 'Quản Trị Viên', 'quantri', 'Hệ thống', 'mod']) expect(both(name), name).toBe(true);
});
