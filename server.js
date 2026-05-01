const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET = process.env.JWT_SECRET || 'eagle-secret';

const dataDir = path.join(__dirname, 'data');
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir);
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const files = {
  users: path.join(dataDir, 'users.json'),
  config: path.join(dataDir, 'config.json'),
  winners: path.join(dataDir, 'winners.json'),
  submissions: path.join(dataDir, 'submissions.json')
};

function ensure(file, defaultData) { if (!fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(defaultData, null, 2)); }
ensure(files.users, [{ mobile:'9999999999', passwordHash:bcrypt.hashSync('admin123',10), isAdmin:true, joined:false, paymentStatus:'Pending' }]);
ensure(files.config, { entryFee:50, dailyQuestion:'Who will score the most runs in today\'s match?', contestEnabled:true, slotsLeft:100, contestEnd:new Date(Date.now()+86400000).toISOString() });
ensure(files.winners, { winners:[{name:'Demo Winner',photo:'https://i.pravatar.cc/100?img=12',amount:1000}] });
ensure(files.submissions, []);

const read = (f)=>JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f,d)=>fs.writeFileSync(f, JSON.stringify(d, null, 2));
const auth = (token)=>{ try { return jwt.verify(token, SECRET); } catch { return null; } };

const upload = multer({ dest: uploadDir });
app.use(express.json());
app.use('/uploads', express.static(uploadDir));
app.use(express.static(__dirname));

app.get('/api/config', (_,res)=>res.json(read(files.config)));
app.get('/api/winners', (_,res)=>res.json(read(files.winners)));

app.post('/api/signup', (req,res)=>{
  const { mobile, password } = req.body;
  if (!/^\d{10}$/.test(mobile) || !password || password.length < 6) return res.status(400).json({error:'Invalid input'});
  const users = read(files.users); if (users.some(u=>u.mobile===mobile)) return res.status(400).json({error:'User exists'});
  users.push({ mobile, passwordHash:bcrypt.hashSync(password,10), isAdmin:false, joined:false, paymentStatus:'Pending' });
  write(files.users, users); res.json({message:'Signup successful'});
});

app.post('/api/login', (req,res)=>{
  const { mobile, password } = req.body; const users = read(files.users); const user = users.find(u=>u.mobile===mobile);
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) return res.status(401).json({error:'Invalid credentials'});
  const token = jwt.sign({ mobile:user.mobile, isAdmin:user.isAdmin }, SECRET, { expiresIn:'7d' });
  res.json({ token });
});

app.post('/api/me', (req,res)=>{ const p = auth(req.body.token); if(!p) return res.status(401).json({error:'Unauthorized'}); const user=read(files.users).find(u=>u.mobile===p.mobile); res.json({user}); });
app.post('/api/join', (req,res)=>{ const p=auth(req.body.token); if(!p) return res.status(401).json({error:'Unauthorized'}); const config=read(files.config); if(!config.contestEnabled || config.slotsLeft<=0) return res.status(400).json({error:'Contest unavailable'}); const users=read(files.users); const u=users.find(x=>x.mobile===p.mobile); u.joined=true; config.slotsLeft-=1; write(files.users, users); write(files.config, config); res.json({message:'Contest joined successfully'}); });

app.post('/api/submit', upload.single('screenshot'), (req,res)=>{
  const p = auth(req.body.token); if(!p) return res.status(401).json({error:'Unauthorized'});
  const { name, mobile, answer } = req.body;
  if (!name || !/^\d{10}$/.test(mobile) || !answer || !req.file) return res.status(400).json({error:'All fields required'});
  const submissions = read(files.submissions);
  submissions.push({ id:Date.now(), name, mobile, answer, screenshot:`/uploads/${req.file.filename}`, createdAt:new Date().toISOString() });
  write(files.submissions, submissions);
  const users = read(files.users); const u = users.find(x=>x.mobile===p.mobile); if(u) u.paymentStatus='Submitted'; write(files.users, users);
  res.json({message:'Answer submitted successfully'});
});

function adminOnly(req,res,next){ const p=auth(req.body.token); if(!p || !p.isAdmin) return res.status(403).json({error:'Admin only'}); req.user=p; next(); }
app.post('/api/admin/config', adminOnly, (req,res)=>{ const c=read(files.config); c.dailyQuestion=req.body.question; c.entryFee=Number(req.body.entryFee); c.contestEnabled=Boolean(req.body.contestEnabled); write(files.config,c); res.json({message:'Config updated'}); });
app.post('/api/admin/winners', adminOnly, (req,res)=>{ const w=read(files.winners); w.winners.unshift({name:req.body.name, photo:req.body.photo, amount:Number(req.body.amount)}); write(files.winners,w); res.json({message:'Winner added'}); });
app.post('/api/admin/users', adminOnly, (_,res)=>{ res.json({users:read(files.users), submissions:read(files.submissions)}); });

app.get('*', (_, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.listen(PORT, ()=>console.log(`Server running on http://localhost:${PORT}`));
