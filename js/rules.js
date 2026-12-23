// กฎความปลอดภัยของฐานข้อมูล: เจ้าของเห็นทุกอย่าง ผู้ใช้เขียนได้เฉพาะประวัติของตัวเอง และอ่านของคนอื่นไม่ได้
const text = n => `newData.isString() && newData.val().length > 0 && newData.val().length <= ${n}`;
export function rulesFor(uid) {
  if (!/^[A-Za-z0-9]{10,64}$/.test(uid)) throw new Error('uid');
  const owner = `auth != null && auth.uid === '${uid}'`, mine = "auth != null && newData.child('uid').val() === auth.uid && (!data.exists() || data.child('uid').val() === auth.uid)";
  return {
    rules: {
      '.read': owner, '.write': owner,
      passes: { $id: { '.read': 'auth != null' } },
      claims: { $id: { '.read': 'auth != null', '.write': `${mine} && root.child('passes/' + $id).exists()`, uid: { '.validate': 'newData.val() === auth.uid' }, dev: { '.validate': text(40) }, $other: { '.validate': false } } },
      promo: { '.read': true },
      search: { key: { '.read': 'auth != null' } }, // คีย์ค้นเพลงกลาง: คนที่ล็อกอินอ่านได้ เจ้าของแก้ได้คนเดียว
      trials: { // สิทธิ์ใช้ฟรี: บัญชีละครั้ง เริ่มได้เฉพาะตอนเปิดโปรโมชั่น และแก้เวลาเองไม่ได้
        '.indexOn': ['start'],
        $uid: {
          '.read': 'auth != null && auth.uid === $uid',
          '.write': "auth != null && auth.uid === $uid && !data.exists() && newData.exists() && root.child('promo/on').val() === true",
          '.validate': "newData.hasChildren(['name', 'email', 'start'])",
          name: { '.validate': text(100) },
          email: { '.validate': '(data.exists() && newData.val() === data.val()) || newData.val() === auth.token.email' },
          start: { '.validate': '(data.exists() && newData.val() === data.val()) || (!data.exists() && newData.val() === now)' },
          off: { '.validate': `newData.isBoolean() && ${owner}` },
          $other: { '.validate': false },
        },
      },
      sessions: {
        '.indexOn': ['start'],
        $sid: {
          '.write': mine,
          '.validate': "newData.hasChildren(['uid', 'name', 'email', 'pass', 'shop', 'start', 'last', 'on'])",
          uid: { '.validate': 'newData.val() === auth.uid' },
          name: { '.validate': text(100) },
          email: { '.validate': 'newData.val() === auth.token.email' },
          pass: { '.validate': "newData.isString() && (root.child('passes/' + newData.val()).exists() || (newData.val() === 'TRIAL' && root.child('trials/' + auth.uid).exists())) && (!data.exists() || newData.val() === data.val())" },
          shop: { '.validate': "(newData.parent().child('pass').val() === 'TRIAL' && newData.val() === 'TRIAL') || newData.val() === root.child('passes/' + newData.parent().child('pass').val() + '/n').val()" },
          start: { '.validate': '(data.exists() && newData.val() === data.val()) || (!data.exists() && newData.val() === now)' },
          last: { '.validate': 'newData.val() === now' },
          on: { '.validate': 'newData.isBoolean()' },
          $other: { '.validate': false },
        },
      },
    },
  };
}
