import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import logoPath from '../assets/logo.png';
import { robotoRegularBase64 } from './fonts/Roboto-Regular';
import { robotoBoldBase64 } from './fonts/Roboto-Bold';

// Helper to create jsPDF instance with registered Roboto font that supports Turkish characters
function createPDF(): jsPDF {
  const doc = new jsPDF();
  
  // Register Roboto Regular
  doc.addFileToVFS('Roboto-Regular.ttf', robotoRegularBase64);
  doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
  
  // Register Roboto Bold
  doc.addFileToVFS('Roboto-Bold.ttf', robotoBoldBase64);
  doc.addFont('Roboto-Bold.ttf', 'Roboto', 'bold');
  
  // Set default font
  doc.setFont('Roboto', 'normal');
  return doc;
}

async function getLogoBase64(): Promise<string | null> {
  try {
    const response = await fetch(logoPath);
    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
  } catch (e) {
    return null;
  }
}

async function renderHeader(doc: jsPDF, title: string, titleColor: [number, number, number] = [170, 59, 255]) {
  const logoB64 = await getLogoBase64();
  let currentY = 22;
  
  doc.setFont('Roboto', 'bold');
  if (logoB64) {
    doc.addImage(logoB64, 'PNG', 14, 10, 24, 24);
    doc.setFontSize(22);
    doc.setTextColor(...titleColor);
    doc.text(title, 42, 26);
    currentY = 42; 
  } else {
    doc.setFontSize(22);
    doc.setTextColor(...titleColor);
    doc.text(title, 14, 22);
    currentY = 32;
  }
  doc.setFont('Roboto', 'normal');
  return currentY;
}

export async function exportRiderPDF(event: any, items: any[], inventory: any[]) {
  const doc = createPDF();
  let startY = await renderHeader(doc, 'S&L Ops - Etkinlik Rider Dokümanı');
  
  doc.setFontSize(12);
  doc.setTextColor(100, 100, 100);
  doc.text(`Etkinlik: ${event.title}`, 14, startY);
  doc.text(`Tarih: ${event.date === 'STANDART' ? 'Standart' : new Date(event.date).toLocaleDateString('tr-TR')} ${event.time?.substring(0,5) || ''}`, 14, startY + 6);
  
  const tableData = items.map(item => {
    const invObj = item.inventory_id ? inventory.find(i => i.id === item.inventory_id) : null;
    const displayName = item.custom_item || invObj?.brand_model || 'Bilinmiyor';
    return [
      item.category,
      displayName,
      item.quantity.toString(),
      item.priority === 'High' ? 'Kritik' : 'Normal',
      item.notes || '-'
    ];
  });

  autoTable(doc, {
    startY: startY + 12,
    head: [['Kategori', 'Ekipman', 'Adet', 'Öncelik', 'Notlar']],
    body: tableData,
    theme: 'grid',
    styles: { font: 'Roboto', fontStyle: 'normal' },
    headStyles: { font: 'Roboto', fontStyle: 'bold', fillColor: [170, 59, 255] },
  });

  doc.save(`Rider_${event.title.replace(/\s+/g, '_')}.pdf`);
}

export async function exportInventoryPDF(inventory: any[]) {
  const doc = createPDF();
  let startY = await renderHeader(doc, 'S&L Ops - Güncel Envanter Raporu');
  
  const tableData: any[][] = [];
  
  inventory.forEach(item => {
    tableData.push([
      item.category,
      item.brand_model,
      item.quantity.toString(),
      item.serial_no ? item.serial_no : '-',
      item.location,
      item.status
    ]);
    
    if (item.instances && item.instances.length > 0) {
       item.instances.forEach((inst: any, idx: number) => {
         if (inst.serialNo || inst.note) {
            tableData.push([
               '', 
               `   L_ [Ürün ${idx + 1}]`,
               '',
               `Seri: ${inst.serialNo || 'Yok'}`,
               `Not: ${inst.note || '-'}`,
               ''
            ]);
         }
       });
    }
  });

  autoTable(doc, {
    startY: startY + 5,
    head: [['Kategori', 'Marka/Model', 'Adet', 'Seri No(lar)', 'Lokasyon', 'Durum']],
    body: tableData,
    theme: 'striped',
    styles: { font: 'Roboto', fontStyle: 'normal' },
    headStyles: { font: 'Roboto', fontStyle: 'bold', fillColor: [170, 59, 255] },
  });

  doc.save(`Envanter_Raporu_${new Date().toLocaleDateString('tr-TR').replace(/\./g, '-')}.pdf`);
}

export async function exportPerformancePDF(staffData: any[]) {
  const doc = createPDF();
  let startY = await renderHeader(doc, 'S&L Ops - Personel Performans Raporu');
  
  const tableData = staffData.map(s => [
    s.fullName,
    s.tasksCompleted.toString(),
    s.issuesReported.toString(),
    s.score.toString()
  ]);

  autoTable(doc, {
    startY: startY + 5,
    head: [['Personel', 'Tamamlanan Görev', 'Bildirilen Arıza', 'Toplam Puan (KPI)']],
    body: tableData,
    theme: 'grid',
    styles: { font: 'Roboto', fontStyle: 'normal' },
    headStyles: { font: 'Roboto', fontStyle: 'bold', fillColor: [170, 59, 255] },
  });

  doc.save(`Performans_Raporu_${new Date().toLocaleDateString('tr-TR').replace(/\./g, '-')}.pdf`);
}

export async function exportIssuesPDF(issues: any[], inventory: any[]) {
  const doc = createPDF();
  let startY = await renderHeader(doc, 'S&L Ops - Arıza ve Bakım Raporu', [220, 38, 38]);
  
  const tableData = issues.map(i => {
    const inv = i.inventory_id ? inventory.find(x => x.id === i.inventory_id) : null;
    return [
      new Date(i.issue_date || i.created_at).toLocaleDateString('tr-TR'),
      i.description,
      inv ? inv.brand_model : 'Genel Saha',
      i.status === 'Open' ? 'Açık' : i.status === 'Solving' ? 'İşlemde' : 'Çözüldü',
      i.notes ? i.notes : '-'
    ];
  });

  autoTable(doc, {
    startY: startY + 5,
    head: [['Tarih', 'Arıza Tanımı', 'İlgili Ekipman', 'Durum', 'Saha Notu']],
    body: tableData,
    theme: 'striped',
    styles: { font: 'Roboto', fontStyle: 'normal' },
    headStyles: { font: 'Roboto', fontStyle: 'bold', fillColor: [220, 38, 38] },
    didParseCell: function(data) {
      if (data.column.index === 3) {
        if (data.cell.text[0] === 'Açık') {
          data.cell.styles.fillColor = [254, 226, 226];
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fontStyle = 'bold';
        } else if (data.cell.text[0] === 'İşlemde') {
          data.cell.styles.fillColor = [254, 243, 199];
          data.cell.styles.textColor = [180, 83, 9];
          data.cell.styles.fontStyle = 'bold';
        } else if (data.cell.text[0] === 'Çözüldü') {
          data.cell.styles.fillColor = [220, 252, 231];
          data.cell.styles.textColor = [21, 128, 61];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    }
  });


  doc.save(`Ariza_Raporu_${new Date().toLocaleDateString('tr-TR').replace(/\./g, '-')}.pdf`);
}

export async function exportDashboardPDF(stats: any, recentIssues: any[], events: any[], areas: any[]) {
  const doc = createPDF();
  let startY = await renderHeader(doc, 'S&L Ops - Genel Operasyon Özeti');
  
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(40, 40, 40);
  doc.text('Aktif İstatistikler', 14, startY);
  
  doc.setFont('Roboto', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(80, 80, 80);
  doc.text(`Toplam Etkinlik: ${stats.todayEvents}`, 14, startY + 8);
  doc.text(`Açık Arızalar: ${stats.openIssues}`, 14, startY + 15);
  doc.text(`Bakımdaki Ekipmanlar: ${stats.maintenanceWarnings}`, 14, startY + 22);
  doc.text(`Sistemdeki Personel: ${stats.totalStaff}`, 14, startY + 29);
  
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(40, 40, 40);
  let issuesY = startY + 42;
  doc.text('Son Bildirilen Arızalar', 14, issuesY);
  
  doc.setFont('Roboto', 'normal');
  const tableData = recentIssues.map(i => [
    new Date(i.issue_date || i.created_at).toLocaleDateString('tr-TR'),
    i.description,
    i.status === 'Open' ? 'Açık' : i.status === 'Solving' ? 'İşlemde' : 'Çözüldü',
    i.notes ? i.notes : '-'
  ]);

  autoTable(doc, {
    startY: issuesY + 5,
    head: [['Tarih', 'Arıza Tanımı', 'Durum', 'Saha Notu']],
    body: tableData,
    theme: 'striped',
    styles: { font: 'Roboto', fontStyle: 'normal' },
    headStyles: { font: 'Roboto', fontStyle: 'bold', fillColor: [170, 59, 255] },
    didParseCell: function(data) {
      if (data.column.index === 2) {
        if (data.cell.text[0] === 'Açık') {
          data.cell.styles.fillColor = [254, 226, 226];
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fontStyle = 'bold';
        } else if (data.cell.text[0] === 'İşlemde') {
          data.cell.styles.fillColor = [254, 243, 199];
          data.cell.styles.textColor = [180, 83, 9];
          data.cell.styles.fontStyle = 'bold';
        } else if (data.cell.text[0] === 'Çözüldü') {
          data.cell.styles.fillColor = [220, 252, 231];
          data.cell.styles.textColor = [21, 128, 61];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    }
  });


  let eventsY = (doc as any).lastAutoTable.finalY + 15;
  
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(40, 40, 40);
  doc.text('Etkinlik Tablosu & Detayları', 14, eventsY);
  
  doc.setFont('Roboto', 'normal');
  const eventsData = events.map(e => {
     const area = areas.find(a => a.id === e.area_id);
     return [
        e.date === 'STANDART' ? 'Standart' : new Date(e.date).toLocaleDateString('tr-TR'),
        e.title,
        e.type,
        area ? area.name : 'Mekan Yok',
        e.status === 'Upcoming' ? 'Yaklaşan' : e.status === 'Active' ? 'Aktif' : 'Tamamlandı',
        e.notes ? e.notes : '-'
     ];
  });

  autoTable(doc, {
    startY: eventsY + 5,
    head: [['Tarih', 'Etkinlik', 'Konsep/Tür', 'Mekan', 'Durum', 'Notlar']],
    body: eventsData,
    theme: 'grid',
    styles: { font: 'Roboto', fontStyle: 'normal' },
    headStyles: { font: 'Roboto', fontStyle: 'bold', fillColor: [170, 59, 255] },
  });

  doc.save(`Dashboard_Ozeti_${new Date().toLocaleDateString('tr-TR').replace(/\./g, '-')}.pdf`);
}

export async function exportEventComprehensivePDF(
  event: any, 
  area: any, 
  riderItems: any[], 
  inventory: any[],
  checklist: any | undefined,
  tasks: any[],
  users: any[]
) {
  const doc = createPDF();
  
  // PAGE 1: OVERVIEW
  let startY = await renderHeader(doc, `S&L Ops - Kapsamlı Etkinlik Raporu`);
  
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(40, 40, 40);
  doc.text(`Genel Bilgiler`, 14, startY);
  
  doc.setFont('Roboto', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(80, 80, 80);
  doc.text(`Etkinlik: ${event.title}`, 14, startY + 10);
  doc.text(`Tarih/Saat: ${event.date === 'STANDART' ? 'Standart' : new Date(event.date).toLocaleDateString('tr-TR')} ${event.time?.substring(0,5) || ''}`, 14, startY + 17);
  doc.text(`Tür: ${event.type}`, 14, startY + 24);
  doc.text(`Mekan: ${area?.name || 'Belirtilmedi'}`, 14, startY + 31);
  
  if (event.notes) {
    doc.text(`Notlar: ${event.notes}`, 14, startY + 41, { maxWidth: 180 });
  }

  // PAGE 2: RIDER
  doc.addPage();
  startY = await renderHeader(doc, `Teknik Rider / Ekipman Listesi`);
  
  const riderData = (riderItems || []).map(item => {
    const invObj = item.inventory_id ? inventory.find(i => i.id === item.inventory_id) : null;
    const displayName = item.custom_item || invObj?.brand_model || 'Bilinmiyor';
    return [
      item.category,
      displayName,
      item.quantity.toString(),
      item.status === 'Available' ? 'Uygun' : item.status === 'Missing' ? 'Eksik' : 'Yok'
    ];
  });

  autoTable(doc, {
    startY: startY + 5,
    head: [['Kategori', 'Ekipman', 'Adet', 'Stok Durumu']],
    body: riderData,
    theme: 'grid',
    styles: { font: 'Roboto', fontStyle: 'normal' },
    headStyles: { font: 'Roboto', fontStyle: 'bold', fillColor: [170, 59, 255] },
  });

  // PAGE 3: CHECKLIST & TASKS
  doc.addPage();
  startY = await renderHeader(doc, `Saha Kontrol Listesi (Checklist)`);
  
  const clItems = checklist?.items || [];
  const clData = clItems.length > 0 ? clItems.map((i: any, idx: number) => [
    (idx + 1).toString(),
    i.text,
    i.done ? 'TAMAMLANDI' : 'BEKLİYOR'
  ]) : [['-', 'Checklist Bulunamadı veya Boş', '-']];

  autoTable(doc, {
    startY: startY + 5,
    head: [['#', 'Kontrol Maddesi', 'Durum']],
    body: clData,
    theme: 'striped',
    styles: { font: 'Roboto', fontStyle: 'normal' },
    headStyles: { font: 'Roboto', fontStyle: 'bold', fillColor: [170, 59, 255] },
  });

  const finalY = (doc as any).lastAutoTable.finalY || (startY + 5);
  
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(170, 59, 255);
  doc.text(`Operasyon Görevleri`, 14, finalY + 15);
  
  doc.setFont('Roboto', 'normal');
  const taskData = (tasks || []).map(t => {
    const assignee = t.assignee_id ? users.find(u => u.id === t.assignee_id) : null;
    return [
      t.title,
      assignee ? assignee.full_name : 'Atanmadı',
      t.status === 'Todo' ? 'Bekliyor' : t.status === 'InProgress' ? 'Devam Ediyor' : 'Bitti'
    ];
  });

  autoTable(doc, {
    startY: finalY + 25,
    head: [['Görev Tanımı', 'Sorumlu Personel', 'Durum']],
    body: taskData,
    theme: 'grid',
    styles: { font: 'Roboto', fontStyle: 'normal' },
    headStyles: { font: 'Roboto', fontStyle: 'bold', fillColor: [170, 59, 255] },
  });

  doc.save(`Kapsamli_Etkinlik_${event.title.replace(/\s+/g, '_')}.pdf`);
}

export async function exportDailyReportPDF(
  dateStr: string,
  shifts: any[],
  tasks: any[],
  events: any[],
  areas: any[],
  issues: any[],
  dailyNotes: any[],
  profiles: any[]
) {
  const doc = createPDF();
  
  // Header
  let startY = await renderHeader(doc, `Günlük Operasyon Raporu`);
  
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(40, 40, 40);
  doc.text(`Rapor Tarihi: ${dateStr}`, 14, startY);
  
  // Daily Statistics
  const completedTasks = tasks.filter(t => t.status === 'Done').length;
  const activeTasks = tasks.filter(t => t.status === 'InProgress').length;
  const delayedTasks = tasks.filter(t => t.status === 'Delayed').length;
  const incompleteTasks = tasks.filter(t => t.status === 'Incomplete').length;
  
  doc.setFont('Roboto', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(80, 80, 80);
  doc.text(`Toplam Vardiya: ${shifts.length}`, 14, startY + 10);
  doc.text(`Toplam Etkinlik: ${events.length}`, 14, startY + 17);
  doc.text(`Görev Dağılımı: Bitti: ${completedTasks} | Sahada: ${activeTasks} | Eksik: ${incompleteTasks} | Geciken: ${delayedTasks}`, 14, startY + 24);
  doc.text(`Bildirilen Teknik Sorunlar: ${issues.length}`, 14, startY + 31);
  doc.text(`Yayınlanan Operasyon Notları: ${dailyNotes.length}`, 14, startY + 38);

  let currentY = startY + 48;

  // 1. Bugünün Programı / Events Table
  if (events.length > 0) {
    doc.setFont('Roboto', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(170, 59, 255);
    doc.text('Bugünün Saha Programı', 14, currentY);
    
    doc.setFont('Roboto', 'normal');
    const eventsData = events.map(e => {
      const area = areas.find(a => a.id === e.area_id);
      return [
        e.time || '--:--',
        e.title,
        e.type,
        area ? area.name : 'Genel Alan',
        e.is_standard ? 'Standart Program' : 'Özel Etkinlik'
      ];
    });

    autoTable(doc, {
      startY: currentY + 5,
      head: [['Saat', 'Etkinlik / Program', 'Konsept / Tür', 'Mekan / Alan', 'Tür']],
      body: eventsData,
      theme: 'grid',
      styles: { font: 'Roboto', fontStyle: 'normal' },
      headStyles: { font: 'Roboto', fontStyle: 'bold', fillColor: [170, 59, 255] },
    });

    currentY = (doc as any).lastAutoTable.finalY + 15;
  }

  // Check if we need to add a page break before Tasks table
  if (currentY > 230) {
    doc.addPage();
    currentY = await renderHeader(doc, `Günlük Raporu (Devam)`);
    currentY += 10;
  }

  // 2. Aksiyon Akışı / Tasks Table
  if (tasks.length > 0) {
    doc.setFont('Roboto', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(170, 59, 255);
    doc.text('Aksiyon Akışı & Görev Durumları', 14, currentY);

    doc.setFont('Roboto', 'normal');
    const tasksData = tasks.map(t => {
      const staff = profiles.find(p => p.id === t.assignee_id);
      const statusText = t.status === 'Done' ? 'BİTTİ' :
                         t.status === 'InProgress' ? 'SAHADA' :
                         t.status === 'Incomplete' ? 'EKSİK' :
                         t.status === 'Delayed' ? 'GECİKTİ' : 'YAPILACAK';
      return [
        t.target_time?.substring(0, 5) || '--:--',
        t.title,
        staff ? staff.full_name : 'Atanmamış',
        statusText,
        t.description || '-'
      ];
    });

    autoTable(doc, {
      startY: currentY + 5,
      head: [['Hedef Saat', 'Görev Başlığı', 'Personel', 'Durum', 'Personel Notu']],
      body: tasksData,
      theme: 'grid',
      styles: { font: 'Roboto', fontStyle: 'normal' },
      headStyles: { font: 'Roboto', fontStyle: 'bold', fillColor: [170, 59, 255] },
      didParseCell: function(data) {
        if (data.column.index === 3) {
          if (data.cell.text[0] === 'EKSİK') {
            data.cell.styles.fillColor = [254, 243, 199];
            data.cell.styles.textColor = [180, 83, 9];
            data.cell.styles.fontStyle = 'bold';
          } else if (data.cell.text[0] === 'GECİKTİ') {
            data.cell.styles.fillColor = [254, 226, 226];
            data.cell.styles.textColor = [185, 28, 28];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      }
    });


    currentY = (doc as any).lastAutoTable.finalY + 15;
  }

  // Check page break before Technical Issues
  if (currentY > 220) {
    doc.addPage();
    currentY = await renderHeader(doc, `Günlük Raporu (Devam)`);
    currentY += 10;
  }

  // 3. Teknik Arıza Bildirimleri
  if (issues.length > 0) {
    doc.setFont('Roboto', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(220, 38, 38); // Red color for issues section
    doc.text('Bildirilen Teknik Sorunlar', 14, currentY);

    doc.setFont('Roboto', 'normal');
    const issuesData = issues.map(i => {
      const event = events.find(e => e.id === i.event_id) || { title: 'Genel Saha' };
      const statusText = i.status === 'Open' ? 'ACİL' : i.status === 'Solving' ? 'EKİP ÇALIŞIYOR' : 'ÇÖZÜLDÜ';
      return [
        new Date(i.issue_date || i.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
        i.description,
        event.title,
        statusText,
        i.notes || '-'
      ];
    });

    autoTable(doc, {
      startY: currentY + 5,
      head: [['Saat', 'Sorun Açıklaması', 'İlgili Etkinlik', 'Durum', 'Saha Notu']],
      body: issuesData,
      theme: 'grid',
      styles: { font: 'Roboto', fontStyle: 'normal' },
      headStyles: { font: 'Roboto', fontStyle: 'bold', fillColor: [220, 38, 38] },
      didParseCell: function(data) {
        if (data.column.index === 3) {
          if (data.cell.text[0] === 'ACİL') {
            data.cell.styles.fillColor = [254, 226, 226];
            data.cell.styles.textColor = [185, 28, 28];
            data.cell.styles.fontStyle = 'bold';
          } else if (data.cell.text[0] === 'EKİP ÇALIŞIYOR') {
            data.cell.styles.fillColor = [254, 243, 199];
            data.cell.styles.textColor = [180, 83, 9];
            data.cell.styles.fontStyle = 'bold';
          } else if (data.cell.text[0] === 'ÇÖZÜLDÜ') {
            data.cell.styles.fillColor = [220, 252, 231];
            data.cell.styles.textColor = [21, 128, 61];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      }
    });


    currentY = (doc as any).lastAutoTable.finalY + 15;
  }

  // Check page break before Operation Notes
  if (currentY > 220) {
    doc.addPage();
    currentY = await renderHeader(doc, `Günlük Raporu (Devam)`);
    currentY += 10;
  }

  // 4. Genel ve Saha Operasyon Notları
  if (dailyNotes.length > 0) {
    doc.setFont('Roboto', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(245, 158, 11); // Amber color for notes section
    doc.text('Operasyon ve Saha Geri Bildirim Notları', 14, currentY);

    doc.setFont('Roboto', 'normal');
    const notesData = dailyNotes.map(n => {
      const author = profiles.find(p => p.id === n.created_by);
      const authorName = author 
        ? ((author.role === 'Etkinlik Koordinatörü' || author.role === 'Etkinlik Müdürü' || author.role === 'Asistan')
          ? 'Sistem'
          : `${author.full_name} (${author.role})`) 
        : 'Sistem';
      return [
        new Date(n.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
        n.content,
        authorName
      ];
    });

    autoTable(doc, {
      startY: currentY + 5,
      head: [['Saat', 'Not İçeriği', 'Yayınlayan']],
      body: notesData,
      theme: 'striped',
      styles: { font: 'Roboto', fontStyle: 'normal' },
      headStyles: { font: 'Roboto', fontStyle: 'bold', fillColor: [245, 158, 11] },
    });
  }

  doc.save(`Gun_Raporu_${dateStr.replace(/\s+/g, '_')}.pdf`);
}

export async function exportWeeklyPlanPDF(
  weekDays: string[],
  shifts: any[],
  profiles: any[]
) {
  // Use landscape orientation for a 7-day calendar schedule
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });
  
  // Register Roboto Regular
  doc.addFileToVFS('Roboto-Regular.ttf', robotoRegularBase64);
  doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
  
  // Register Roboto Bold
  doc.addFileToVFS('Roboto-Bold.ttf', robotoBoldBase64);
  doc.addFont('Roboto-Bold.ttf', 'Roboto', 'bold');
  
  // Set default font
  doc.setFont('Roboto', 'normal');

  // Filter active staff profiles (excluding entertainment manager and assistant)
  const staffUsers = profiles.filter(u => 
    (u.role === 'Ekip Personeli' || 
     u.role === 'Asistan' || 
     u.role === 'Ses & Işık Müdürü' || 
     u.role === 'Ses & Işık Müdür Yardımcısı' || 
     u.role === 'Sahne Müdürü') && 
    u.active !== false
  ) || [];

  
  // Sort staff by name
  staffUsers.sort((a, b) => a.full_name.localeCompare(b.full_name, 'tr'));

  const staffCount = staffUsers.length;

  // Dynamically calculate font size and padding to ensure it fits on a single page
  let fontSize = 9;
  let cellPadding = 2.5;
  let titleFontSize = 22;
  let headerSpacing = 6;
  
  if (staffCount > 20) {
    fontSize = 6.5;
    cellPadding = 0.8;
    titleFontSize = 16;
    headerSpacing = 4;
  } else if (staffCount > 15) {
    fontSize = 7.5;
    cellPadding = 1.2;
    titleFontSize = 18;
    headerSpacing = 5;
  } else if (staffCount > 10) {
    fontSize = 8.5;
    cellPadding = 1.8;
    titleFontSize = 20;
    headerSpacing = 5;
  }
  
  // Render header
  const title = 'Sound and Light - Haftalık Vardiya Planı';
  const logoB64 = await getLogoBase64();
  let currentY = 22;
  
  doc.setFont('Roboto', 'bold');
  if (logoB64) {
    // If table is very large, shrink the logo a bit to gain vertical space
    const logoSize = staffCount > 15 ? 18 : 24;
    doc.addImage(logoB64, 'PNG', 14, 8, logoSize, logoSize);
    doc.setFontSize(titleFontSize);
    doc.setTextColor(170, 59, 255);
    doc.text(title, 14 + logoSize + 4, 20);
    currentY = 8 + logoSize + 4; 
  } else {
    doc.setFontSize(titleFontSize);
    doc.setTextColor(170, 59, 255);
    doc.text(title, 14, 18);
    currentY = 24;
  }
  doc.setFont('Roboto', 'normal');
  
  // Date Range string
  const firstDate = new Date(weekDays[0]);
  const lastDate = new Date(weekDays[6]);
  const dateRangeStr = `${firstDate.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })} - ${lastDate.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}`;
  
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(fontSize + 3); // Slightly larger than table text
  doc.setTextColor(60, 60, 60);
  doc.text(`Tarih Aralığı: ${dateRangeStr}`, 14, currentY);
  
  doc.setFont('Roboto', 'normal');
  
  // Prepare Table Columns
  const headers = ['Personel'];
  const dayNames = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
  
  weekDays.forEach((dateStr, idx) => {
    const d = new Date(dateStr);
    const formattedDay = `${dayNames[idx]}\n${d.getDate()}.${(d.getMonth() + 1).toString().padStart(2, '0')}`;
    headers.push(formattedDay);
  });
  
  // Prepare Table Rows
  const tableRows = staffUsers.map(user => {
    const row = [user.full_name];
    
    weekDays.forEach(dateStr => {
      // Find shifts for this day and this user
      const dayShifts = shifts.filter(s => s.date === dateStr && s.assignees?.includes(user.id)) || [];
      if (dayShifts.length > 0) {
        const shiftTexts = dayShifts.map(s => {
          const namePart = s.name.replace(' Vardiyası', '').trim();
          const nameLower = namePart.toLowerCase();
          const isOff = nameLower === 'off' || nameLower.includes('off');
          const isLeave = nameLower === 'üi' || nameLower === 'ücretli/ücretsiz izin' || nameLower.includes('izin') || nameLower.includes('ücretli') || nameLower.includes('üi');
          if (isOff || isLeave) {
            return namePart;
          }
          const timePart = `${s.start_time?.substring(0, 5)}-${s.end_time?.substring(0, 5)}`;
          return `${namePart}\n(${timePart})`;
        });
        row.push(shiftTexts.join('\n\n'));
      } else {
        row.push('OFF');
      }
    });
    
    return row;
  });
  
  autoTable(doc, {
    startY: currentY + headerSpacing,
    head: [headers],
    body: tableRows,
    theme: 'grid',
    margin: { left: 10.5, right: 10.5, top: 10, bottom: 10 },
    styles: { 
      font: 'Roboto', 
      fontSize: fontSize, 
      halign: 'center', 
      valign: 'middle', 
      cellPadding: cellPadding 
    },
    columnStyles: {
      0: { halign: 'left', fontStyle: 'bold', cellWidth: 38 },
      1: { cellWidth: 34 },
      2: { cellWidth: 34 },
      3: { cellWidth: 34 },
      4: { cellWidth: 34 },
      5: { cellWidth: 34 },
      6: { cellWidth: 34 },
      7: { cellWidth: 34 }
    },
    headStyles: { 
      font: 'Roboto', 
      fontStyle: 'bold', 
      fillColor: [170, 59, 255], 
      textColor: [255, 255, 255],
      fontSize: fontSize + 1
    },
    didParseCell: function(data) {
      if (data.column.index > 0) {
        const cellText = data.cell.text.join('\n');
        const cellLower = cellText.toLowerCase();
        const isOff = cellLower === 'off' || cellLower.includes('off');
        const isLeave = cellLower === 'üi' || cellLower.includes('üi') || cellLower.includes('izin') || cellLower.includes('ücretli');
        
        if (isOff) {
          data.cell.styles.fillColor = [254, 226, 226]; // Soft red
          data.cell.styles.textColor = [185, 28, 28];   // Dark red
          data.cell.styles.fontStyle = 'bold';
        } else if (isLeave) {
          data.cell.styles.fillColor = [254, 252, 191]; // Soft bright yellow
          data.cell.styles.textColor = [133, 77, 14];    // Dark yellow/brown
          data.cell.styles.fontStyle = 'bold';
        }
      }
    }
  });
  
  const dateFilename = weekDays[0].replace(/-/g, '_');
  doc.save(`Haftalik_Plan_${dateFilename}.pdf`);
}

export async function exportWeeklyEventsPDF(
  dateRangeStr: string,
  weeklyData: { dateStr: string; dayName: string; events: any[] }[],
  areas: any[]
) {
  // Use landscape orientation for a 7-day schedule
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });
  
  // Register Roboto Regular
  doc.addFileToVFS('Roboto-Regular.ttf', robotoRegularBase64);
  doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
  
  // Register Roboto Bold
  doc.addFileToVFS('Roboto-Bold.ttf', robotoBoldBase64);
  doc.addFont('Roboto-Bold.ttf', 'Roboto', 'bold');
  
  // Set default font
  doc.setFont('Roboto', 'normal');

  // Find all area IDs that have at least one event scheduled this week
  const activeAreaIds = new Set<string>();
  weeklyData.forEach(day => {
    day.events.forEach(e => {
      activeAreaIds.add(e.area_id || 'genel-alan');
    });
  });

  // Filter areas to only show those that have events this week
  const sortedAreas = areas
    .filter(a => activeAreaIds.has(a.id))
    .sort((a, b) => {
      if (a.id === 'genel-alan') return 1;
      if (b.id === 'genel-alan') return -1;
      return a.name.localeCompare(b.name, 'tr');
    });

  const rowCount = sortedAreas.length || 1; // Fallback to 1 for the empty message row

  // Calculate the maximum number of events in a single cell to determine height density
  let maxEventsInSingleCell = 1;
  sortedAreas.forEach(area => {
    weeklyData.forEach(day => {
      const count = day.events.filter(e => (e.area_id || 'genel-alan') === area.id).length;
      if (count > maxEventsInSingleCell) {
        maxEventsInSingleCell = count;
      }
    });
  });

  // Calculate density factor (combining row count and text line heights)
  const density = rowCount * (maxEventsInSingleCell * 0.8 + 0.2);

  // Dynamically calculate font size and padding to ensure it fits on a single page
  let fontSize = 9;
  let cellPadding = 2.5;
  let titleFontSize = 22;
  let headerSpacing = 6;
  
  if (density > 25) {
    fontSize = 6;
    cellPadding = 0.6;
    titleFontSize = 14;
    headerSpacing = 3;
  } else if (density > 18) {
    fontSize = 7;
    cellPadding = 1.0;
    titleFontSize = 16;
    headerSpacing = 4;
  } else if (density > 12) {
    fontSize = 8;
    cellPadding = 1.6;
    titleFontSize = 18;
    headerSpacing = 5;
  } else if (density > 8) {
    fontSize = 8.5;
    cellPadding = 2.0;
    titleFontSize = 20;
    headerSpacing = 5;
  }

  // Render header
  const title = 'Sound and Light - Haftalık Etkinlik Programı';
  const logoB64 = await getLogoBase64();
  let currentY = 22;
  
  doc.setFont('Roboto', 'bold');
  if (logoB64) {
    const logoSize = density > 15 ? 16 : 24;
    doc.addImage(logoB64, 'PNG', 14, 6, logoSize, logoSize);
    doc.setFontSize(titleFontSize);
    doc.setTextColor(170, 59, 255);
    doc.text(title, 14 + logoSize + 4, 16);
    currentY = 6 + logoSize + 3; 
  } else {
    doc.setFontSize(titleFontSize);
    doc.setTextColor(170, 59, 255);
    doc.text(title, 14, 14);
    currentY = 20;
  }
  doc.setFont('Roboto', 'normal');

  doc.setFont('Roboto', 'bold');
  doc.setFontSize(fontSize + 3);
  doc.setTextColor(60, 60, 60);
  doc.text(`Haftalık Dönem: ${dateRangeStr}`, 14, currentY);

  // Prepare Table Columns (Days)
  const headers = ['Mekan / Alan'];
  weeklyData.forEach(day => {
    const [dayPart, monthPart] = day.dateStr.split('.');
    const formattedDay = `${day.dayName}\n${dayPart}.${monthPart}`;
    headers.push(formattedDay);
  });

  // Prepare Table Rows
  let tableRows: any[][] = [];
  if (sortedAreas.length === 0) {
    tableRows.push([
      'Bu hafta planlanmış etkinlik bulunmamaktadır.',
      'OFF', 'OFF', 'OFF', 'OFF', 'OFF', 'OFF', 'OFF'
    ]);
  } else {
    sortedAreas.forEach(area => {
      const row = [area.name];
      
      weeklyData.forEach(day => {
        const matchingEvents = day.events.filter(e => {
          const eventAreaId = e.area_id || 'genel-alan';
          return eventAreaId === area.id;
        });
        
        if (matchingEvents.length > 0) {
          const eventTexts = matchingEvents.map(e => {
            const timeStr = e.time?.substring(0, 5) || '--:--';
            return `${e.title}\n(${timeStr})`;
          });
          row.push(eventTexts.join('\n\n'));
        } else {
          row.push('OFF');
        }
      });
      
      tableRows.push(row);
    });
  }

  autoTable(doc, {
    startY: currentY + headerSpacing,
    head: [headers],
    body: tableRows,
    theme: 'grid',
    margin: { left: 10.5, right: 10.5, top: 10, bottom: 10 },
    styles: { 
      font: 'Roboto', 
      fontSize: fontSize, 
      halign: 'center', 
      valign: 'middle', 
      cellPadding: cellPadding 
    },
    columnStyles: {
      0: { halign: 'left', fontStyle: 'bold', cellWidth: 52 },
      1: { cellWidth: 32 },
      2: { cellWidth: 32 },
      3: { cellWidth: 32 },
      4: { cellWidth: 32 },
      5: { cellWidth: 32 },
      6: { cellWidth: 32 },
      7: { cellWidth: 32 }
    },
    headStyles: { 
      font: 'Roboto', 
      fontStyle: 'bold', 
      fillColor: [170, 59, 255], 
      textColor: [255, 255, 255],
      fontSize: fontSize + 1
    },
    didParseCell: function(data) {
      if (data.cell.text[0] === 'Bu hafta planlanmış etkinlik bulunmamaktadır.') {
        data.cell.styles.textColor = [150, 150, 150];
        data.cell.styles.fontStyle = 'italic';
      }
      
      // Style columns 1-7 (the days) to be red if unscheduled (OFF) or green if scheduled
      if (data.column.index > 0) {
        if (data.cell.text[0] === 'OFF') {
          // Unscheduled (Soft Red)
          data.cell.styles.fillColor = [254, 226, 226]; // Soft red background
          data.cell.styles.textColor = [185, 28, 28];   // Dark red text
          data.cell.styles.fontStyle = 'bold';
        } else if (data.cell.text[0] !== 'Bu hafta planlanmış etkinlik bulunmamaktadır.') {
          // Scheduled (Soft Green)
          data.cell.styles.fillColor = [220, 252, 231]; // Soft green background
          data.cell.styles.textColor = [21, 128, 61];    // Dark green text
          data.cell.styles.fontStyle = 'bold';
        }
      }
    }
  });

  const dateFilename = dateRangeStr.replace(/\s+/g, '_').replace(/\./g, '-');
  doc.save(`Haftalik_Etkinlik_Programi_${dateFilename}.pdf`);
}

