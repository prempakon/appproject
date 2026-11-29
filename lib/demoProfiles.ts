// Multi-profession demo resumes used for presentations and workshops.
// These never touch saved user records unless the user presses "นำไปใช้".

import type { ResumeData } from './platform.types';

export interface DemoProfile {
  id: string;
  label: string;
  tagline: string;
  description: string;
  resume: ResumeData;
}

export const DEMO_PROFILES: DemoProfile[] = [
  {
    id: 'teacher',
    label: 'ครู / การศึกษา',
    tagline: 'ครูภาษาอังกฤษระดับมัธยมศึกษา',
    description: 'เหมาะสำหรับสาธิตสายการศึกษา: แผนการสอน กิจกรรมห้องเรียน และใบรับรองการสอนภาษา',
    resume: {
      fullName: 'นางสาวกานต์ติมา ใจดี',
      headline: 'ครูภาษาอังกฤษ (English Teacher)',
      email: 'kantima.teacher@example.com',
      phone: '086-234-1188',
      location: 'จังหวัดเลย',
      website: 'https://portfolio.example.com/kantima',
      github: '',
      summary:
        'ครูภาษาอังกฤษที่มีประสบการณ์จัดการเรียนรู้แบบ Active Learning สำหรับนักเรียนมัธยมศึกษา\nถนัดการออกแบบแผนการสอนที่เชื่อมโยงชีวิตจริง ใช้สื่อดิจิทัลและกิจกรรมกลุ่มเพื่อให้นักเรียนกล้า speaking\nสนใจพัฒนาทักษะการออกแบบหลักสูตรและการวัดผลตามมาตรฐานการศึกษา',
      skills: ['การสอนภาษาอังกฤษ', 'การออกแบบแผนการสอน', 'Classroom Management', 'Google Classroom', 'การวัดและประเมินผล', 'การสื่อสาร'],
      education: [
        {
          id: 'demo-teacher-edu-1',
          degree: 'ครุศาสตรบัณฑิต สาขาวิชาภาษาอังกฤษ',
          institution: 'มหาวิทยาลัยราชภัฏเลย',
          year: '2562 – 2566',
          gpa: '3.62',
        },
      ],
      experiences: [
        {
          id: 'demo-teacher-exp-1',
          role: 'นักศึกษาฝึกประสบการณ์วิชาชีพครู',
          company: 'โรงเรียนเลยพิทยาคม',
          start: 'มิ.ย. 2565',
          end: 'ก.พ. 2566',
          details:
            'สอนภาษาอังกฤษชั้นมัธยมศึกษาปีที่ 3 จำนวน 4 ห้องเรียน\nออกแบบแผนการสอนแบบ Task-based Learning และจัดกิจกรรม English Camp\nประเมินผลผู้เรียนและจัดทำรายงานผลสัมฤทธิ์ร่วมกับครูพี่เลี้ยง',
        },
      ],
      projects: [
        {
          id: 'demo-teacher-proj-1',
          name: 'สื่อการสอนคำศัพท์ผ่านเกมดิจิทัล',
          detail: 'พัฒนาเกม Quizizz และบอร์ดเกมคำศัพท์สำหรับนักเรียนชั้น ม.3 ผลลัพธ์: คะแนนทดสอบคำศัพท์เฉลี่ยเพิ่มขึ้น 18%',
          link: 'https://portfolio.example.com/kantima/vocab-game',
        },
      ],
      certifications: [
        'TESOL Fundamentals · British Council (2566)',
        'Google Certified Educator Level 1 · Google (2565)',
      ],
      certificateItems: [
        { id: 'demo-teacher-cert-1', name: 'TESOL Fundamentals', issuer: 'British Council', date: '2566', documented: true },
        { id: 'demo-teacher-cert-2', name: 'Google Certified Educator Level 1', issuer: 'Google', date: '2565', documented: true },
      ],
      accent: 'emerald',
    },
  },
  {
    id: 'healthcare',
    label: 'สุขภาพ / การแพทย์',
    tagline: 'พยาบาลวิชาชีพ (โรงพยาบาลทั่วไป)',
    description: 'เหมาะสำหรับสาธิตสายสุขภาพ: การดูแลผู้ป่วย หลักฐานการอบรม และทักษะทางคลินิก',
    resume: {
      fullName: 'นายแพทย์ธนกฤต วัฒนสุข',
      headline: 'พยาบาลวิชาชีพ / ผู้ช่วยแพทย์',
      email: 'thanakrit.health@example.com',
      phone: '089-771-2244',
      location: 'จังหวัดขอนแก่น',
      website: '',
      github: '',
      summary:
        'บุคลากรสายสุขภาพที่ผ่านการฝึกปฏิบัติงานในหอผู้ป่วยอายุรกรรมและห้องฉุกเฉิน\nให้การพยาบาลพื้นฐานและช่วยเหลือทีมแพทย์ตามมาตรฐานความปลอดภัยผู้ป่วย\nสนใจต่อยอดด้านการพยาบาลฉุกเฉินและการดูแลผู้สูงอายุ',
      skills: ['การพยาบาลพื้นฐาน', 'การประเมินสัญญาณชีพ', 'การปฐมพยาบาล', 'Infection Control', 'การสื่อสารกับผู้ป่วย', 'บันทึกทางการพยาบาล'],
      education: [
        {
          id: 'demo-health-edu-1',
          degree: 'พยาบาลศาสตรบัณฑิต',
          institution: 'มหาวิทยาลัยขอนแก่น',
          year: '2561 – 2565',
          gpa: '3.41',
        },
      ],
      experiences: [
        {
          id: 'demo-health-exp-1',
          role: 'นักศึกษาพยาบาลฝึกปฏิบัติงาน',
          company: 'โรงพยาบาลศรีนครินทร์',
          start: 'พ.ค. 2564',
          end: 'มี.ค. 2565',
          details:
            'ดูแลผู้ป่วยอายุรกรรม 6–8 เตียงต่อเวร บันทึกสัญญาณชีพและให้ยาตามแผนการรักษา\nร่วมทีม CPR และส่งต่อผู้ป่วยฉุกเฉินภายใต้การ supervise ของพยี่เลี้ยง\nจัดทำแผนการสอนสุขภาพผู้ป่วยโรคเบาหวาน',
        },
      ],
      projects: [
        {
          id: 'demo-health-proj-1',
          name: 'คู่มือดูแลแผลกดทับสำหรับญาติผู้ป่วย',
          detail: 'จัดทำสื่อให้ความรู้และสาธิตการพลิกตัวผู้ป่วย ลดอัตราแผลกดทับในหอผู้ป่วยได้ 25%',
          link: '',
        },
      ],
      certifications: [
        'Basic Life Support (BLS) · Thai Red Cross (2565)',
        'Infection Control for Healthcare Workers · กรมควบคุมโรค (2564)',
      ],
      certificateItems: [
        { id: 'demo-health-cert-1', name: 'Basic Life Support (BLS)', issuer: 'สภากาชาดไทย', date: '2565', documented: true },
        { id: 'demo-health-cert-2', name: 'Infection Control for Healthcare Workers', issuer: 'กรมควบคุมโรค', date: '2564', documented: true },
      ],
      accent: 'rose',
    },
  },
  {
    id: 'accountant',
    label: 'บัญชี / การเงิน',
    tagline: 'นักบัญชี junior พร้อมสอบ CPD',
    description: 'เหมาะสำหรับสาธิตสายบัญชี: งบการเงิน ภาษี และใบรับรองโปรแกรมสำเร็จรูป',
    resume: {
      fullName: 'นางสาวพิมพ์ชนก ทรัพย์เจริญ',
      headline: 'นักบัญชี (Accountant)',
      email: 'pimchanok.acc@example.com',
      phone: '082-559-4410',
      location: 'กรุงเทพมหานคร',
      website: 'https://portfolio.example.com/pimchanok',
      github: '',
      summary:
        'นักบัญชีที่มีพื้นฐานการจัดทำบัญชีและภาษีตามมาตรฐาน TFRS\nถนัดการใช้ Excel และโปรแกรมสำเร็จรูปในการกระทบยอดและปิดงบรายเดือน\nสนใจพัฒนาทักษะการวิเคราะห์ต้นทุนและการวางแผนภาษีสำหรับธุรกิจขนาดกลาง',
      skills: ['การบันทึกบัญชี', 'งบการเงิน', 'ภาษีมูลค่าเพิ่ม (VAT)', 'Excel ขั้นสูง', 'Express Accounting', 'การกระทบยอดธนาคาร'],
      education: [
        {
          id: 'demo-acc-edu-1',
          degree: 'บัญชีบัณฑิต สาขาการบัญชี',
          institution: 'มหาวิทยาลัยธรรมศาสตร์',
          year: '2562 – 2566',
          gpa: '3.55',
        },
      ],
      experiences: [
        {
          id: 'demo-acc-exp-1',
          role: 'นักศึกษาฝึกงานฝ่ายบัญชี',
          company: 'บริษัท สยามบัญชี จำกัด',
          start: 'มิ.ย. 2565',
          end: 'ส.ค. 2565',
          details:
            'บันทึกใบสำคัญจ่ายและใบสำคัญรับ กระทบยอดธนาคารรายเดือน\nจัดทำรายงานภาษีซื้อ–ภาษีขาย และช่วยปิดงบการเงินไตรมาส\nตรวจสอบเอกสารค่าใช้จ่ายให้ถูกต้องตามข้อกำหนดสรรพากร',
        },
      ],
      projects: [
        {
          id: 'demo-acc-proj-1',
          name: 'แบบจำลองงบการเงินร้านค้าออนไลน์',
          detail: 'จัดทำงบกำไรขาดทุนและกระแสเงินสด 12 เดือน พร้อมวิเคราะห์จุดคุ้มทุน ผลลัพธ์: ระบุค่าใช้จ่ายซ้ำซ้อนได้ 8%',
          link: '',
        },
      ],
      certifications: [
        'Express Accounting Fundamentals · Express (2565)',
        'Excel for Accounting · Coursera (2564)',
      ],
      certificateItems: [
        { id: 'demo-acc-cert-1', name: 'Express Accounting Fundamentals', issuer: 'Express', date: '2565', documented: true },
        { id: 'demo-acc-cert-2', name: 'Excel for Accounting', issuer: 'Coursera', date: '2564', documented: true },
      ],
      accent: 'amber',
    },
  },
  {
    id: 'art-hospitality',
    label: 'ศิลปะ / การบริการ',
    tagline: 'นักออกแบบกราฟิก + งานบริการโรงแรม',
    description: 'เหมาะสำหรับสาธิตสายสร้างสรรค์และการบริการ: แบรนด์ รูปแบบงาน และประสบการณ์หน้าร้าน',
    resume: {
      fullName: 'นายปวริศ อารีย์วงศ์',
      headline: 'Graphic Designer & Hospitality Service',
      email: 'pawarisa.art@example.com',
      phone: '090-118-7733',
      location: 'จังหวัดเชียงใหม่',
      website: 'https://portfolio.example.com/pawarisa',
      github: '',
      summary:
        'นักออกแบบกราฟิกที่มีประสบการณ์ออกแบบแบรนด์ร้านอาหารและสื่อโซเชียล\nเคยทำงานโรงแรมระดับ 4 ดาวจึงเข้าใจงานบริการและการสื่อสารกับลูกค้า\nสนใจรวมทักษะดีไซน์และการบริการเพื่อสร้างประสบการณ์แบรนด์ที่จับต้องได้',
      skills: ['Adobe Photoshop', 'Illustrator', 'Canva', 'Brand Identity', 'Social Media Design', 'งานบริการลูกค้า', 'English Communication'],
      education: [
        {
          id: 'demo-art-edu-1',
          degree: 'ศิลปกรรมศาสตรบัณฑิต สาขาการออกแบบนิเทศศิลป์',
          institution: 'มหาวิทยาลัยเชียงใหม่',
          year: '2561 – 2565',
          gpa: '3.34',
        },
      ],
      experiences: [
        {
          id: 'demo-art-exp-1',
          role: 'Graphic Design Intern',
          company: 'Studio Lanna Creative',
          start: 'พ.ค. 2564',
          end: 'ก.ค. 2564',
          details: 'ออกแบบโลโก้และสื่อโซเชียลให้ร้านค้า 5 แบรนด์ ส่งมอบงานตรงเวลา 100%',
        },
        {
          id: 'demo-art-exp-2',
          role: 'พนักงานบริการส่วนหน้า (Part-time)',
          company: 'Lanna Boutique Hotel',
          start: 'พ.ย. 2564',
          end: 'ก.พ. 2565',
          details: 'ต้อนรับแขกต่างชาติ ดูแลการเช็กอิน–เช็กเอาต์ และประสานงานHousekeeping',
        },
      ],
      projects: [
        {
          id: 'demo-art-proj-1',
          name: 'Rebranding ร้านกาแฟท้องถิ่น',
          detail: 'ออกแบบโลโก้ เมนู และแพ็กเกจ พร้อมใช้งานจริงในร้าน ผลลัพธ์: ยอดติดตามโซเชียลเพิ่ม 2 เท่าใน 2 เดือน',
          link: 'https://portfolio.example.com/pawarisa/cafe-brand',
        },
      ],
      certifications: [
        'Adobe Certified Professional – Photoshop · Adobe (2565)',
        'Hospitality Service Excellence · Coursera (2564)',
      ],
      certificateItems: [
        { id: 'demo-art-cert-1', name: 'Adobe Certified Professional – Photoshop', issuer: 'Adobe', date: '2565', documented: true },
        { id: 'demo-art-cert-2', name: 'Hospitality Service Excellence', issuer: 'Coursera', date: '2564', documented: true },
      ],
      accent: 'violet',
    },
  },
  {
    id: 'developer',
    label: 'ซอฟต์แวร์ / ไอที',
    tagline: 'Frontend Developer (React / Next.js)',
    description: 'เหมาะสำหรับสาธิตสายเทคโนโลยี: โปรเจกต์เว็บ ทักษะโค้ด และใบรับรองคลาวด์',
    resume: {
      fullName: 'นายกิตติศักดิ์ โค้ดดี',
      headline: 'Frontend Developer (React / Next.js)',
      email: 'kittisak.dev@example.com',
      phone: '061-445-8899',
      location: 'จังหวัดเลย / Remote',
      website: 'https://github.com/kittisak-dev',
      github: 'github.com/kittisak-dev',
      summary:
        'นักพัฒนาฟรอนต์เอนด์ที่ถนัด React, Next.js และ TypeScript\nชอบออกแบบ UI ที่ใช้งานง่ายและเข้าถึงได้ พร้อมทำงานร่วมกับทีมดีไซน์และหลังบ้าน\nสนใจเติบโตด้าน Full-stack และ Cloud Deployment',
      skills: ['React', 'Next.js', 'TypeScript', 'Tailwind CSS', 'Supabase', 'Git', 'REST API', 'UI/UX'],
      education: [
        {
          id: 'demo-dev-edu-1',
          degree: 'วิทยาศาสตรบัณฑิต สาขาวิทยาการคอมพิวเตอร์',
          institution: 'มหาวิทยาลัยราชภัฏเลย',
          year: '2562 – 2566',
          gpa: '3.48',
        },
      ],
      experiences: [
        {
          id: 'demo-dev-exp-1',
          role: 'Frontend Developer Intern',
          company: 'Nova Software Studio',
          start: 'มิ.ย. 2565',
          end: 'ก.ย. 2565',
          details:
            'พัฒนา dashboard ด้วย React + TypeScript และเชื่อม REST API\nปรับปรุง performance หน้า list ให้โหลดเร็วขึ้น 35%\nร่วม code review และเขียนเอกสาร component',
        },
      ],
      projects: [
        {
          id: 'demo-dev-proj-1',
          name: 'ระบบวิเคราะห์พอร์ตโฟลิโอด้วย AI',
          detail: 'เว็บแอปอัปโหลดผลงานและวิเคราะห์ทักษะด้วย AI พัฒนาด้วย Next.js, Supabase และ Tailwind CSS',
          link: 'https://github.com/kittisak-dev/portfolio-ai',
        },
      ],
      certifications: [
        'Meta Front-End Developer · Coursera (2565)',
        'AWS Cloud Practitioner Essentials · AWS (2564)',
      ],
      certificateItems: [
        { id: 'demo-dev-cert-1', name: 'Meta Front-End Developer', issuer: 'Coursera', date: '2565', documented: true },
        { id: 'demo-dev-cert-2', name: 'AWS Cloud Practitioner Essentials', issuer: 'AWS', date: '2564', documented: true },
      ],
      accent: 'ocean',
    },
  },
  {
    id: 'cross-disciplinary',
    label: 'สายผสม / หลายใบรับรอง',
    tagline: 'การตลาดดิจิทัล + ข้อมูล + งานอีเวนต์',
    description: 'เหมาะสำหรับสาธิตผู้เรียนที่สะสมหลายทักษะข้ามสาย เพื่อทดสอบการจับคู่งานแบบ universal',
    resume: {
      fullName: 'นางสาวณัฐริกา หลากหลาย',
      headline: 'Digital Marketing & Data Analyst (Multi-skilled)',
      email: 'nattarika.multi@example.com',
      phone: '095-663-2200',
      location: 'จังหวัดกรุงเทพมหานคร',
      website: 'https://portfolio.example.com/nattarika',
      github: 'github.com/nattarika-data',
      summary:
        'ผู้เรียนสายผสมที่รวมการตลาดดิจิทัล การวิเคราะห์ข้อมูล และการจัดอีเวนต์ไว้ด้วยกัน\nถนัดใช้ข้อมูลตัดสินใจ campaign และสื่อสารกับทีมข้ามสาย\nกำลังมองหางานที่ได้ใช้ทั้งความคิดสร้างสรรค์และการวิเคราะห์ไปพร้อมกัน',
      skills: ['Digital Marketing', 'Google Analytics', 'Data Analysis', 'Excel / Power BI', 'Content Creation', 'Event Coordination', 'English Communication'],
      education: [
        {
          id: 'demo-multi-edu-1',
          degree: 'บริหารธุรกิจบัณฑิต สาขาการตลาด',
          institution: 'มหาวิทยาลัยราชภัฏเลย',
          year: '2561 – 2565',
          gpa: '3.29',
        },
      ],
      experiences: [
        {
          id: 'demo-multi-exp-1',
          role: 'Marketing Intern',
          company: 'Local Brand Hub',
          start: 'มี.ค. 2565',
          end: 'มิ.ย. 2565',
          details: 'ดูแล content ปฏิทินโซเชียล วิเคราะห์ insight ด้วย Google Analytics และรายงานผลรายสัปดาห์',
        },
        {
          id: 'demo-multi-exp-2',
          role: 'ผู้ประสานงานอีเวนต์ (Freelance)',
          company: 'Loei Creative Fair',
          start: 'ธ.ค. 2565',
          end: 'ม.ค. 2566',
          details: 'ประสานงานผู้ขาย 25 ราย ดูแลตารางงานและงบประมาณ event ภายใน 2 วัน',
        },
      ],
      projects: [
        {
          id: 'demo-multi-proj-1',
          name: 'แคมเปญเปิดตัวสินค้าชุมชน',
          detail: 'วางแผน content และ测วัดผลด้วย GA4 ผลลัพธ์: ยอดเข้าชมเพิ่ม 140% และมียอดสั่งซื้อครั้งแรก 60 ออเดอร์',
          link: '',
        },
      ],
      certifications: [
        'Google Analytics 4 Certification · Google (2565)',
        'Digital Marketing Fundamentals · Google (2564)',
        'Power BI Essential Training · LinkedIn Learning (2565)',
      ],
      certificateItems: [
        { id: 'demo-multi-cert-1', name: 'Google Analytics 4 Certification', issuer: 'Google', date: '2565', documented: true },
        { id: 'demo-multi-cert-2', name: 'Digital Marketing Fundamentals', issuer: 'Google', date: '2564', documented: true },
        { id: 'demo-multi-cert-3', name: 'Power BI Essential Training', issuer: 'LinkedIn Learning', date: '2565', documented: true },
      ],
      accent: 'graphite',
    },
  },
];
