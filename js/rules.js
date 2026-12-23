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
      sessions: {
        '.indexOn': ['start'],
        $sid: {
          '.write': mine,
          '.validate': "newData.hasChildren(['uid', 'name', 'email', 'pass', 'shop', 'start', 'last', 'on'])",
          uid: { '.validate': 'newData.val() === auth.uid' },
          name: { '.validate': text(100) },
          email: { '.validate': 'newData.val() === auth.token.email' },
          pass: { '.validate': "newData.isString() && root.child('passes/' + newData.val()).exists() && (!data.exists() || newData.val() === data.val())" },
          shop: { '.validate': "newData.val() === root.child('passes/' + newData.parent().child('pass').val() + '/n').val()" },
          start: { '.validate': '(data.exists() && newData.val() === data.val()) || (!data.exists() && newData.val() === now)' },
          last: { '.validate': 'newData.val() === now' },
          on: { '.validate': 'newData.isBoolean()' },
          $other: { '.validate': false },
        },
      },
    },
  };
}
