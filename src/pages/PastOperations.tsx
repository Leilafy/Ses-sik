import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Users, 
  Award, 
  TrendingUp, 
  MapPin, 
  Activity, 
  FileText, 
  ShieldAlert, 
  Zap, 
  Timer, 
  UserCheck,
  Plus,
  Trash2,
  Edit,
  X
} from 'lucide-react';
import { StatCard } from '../components/dashboard/StatCard';
import { exportDailyReportPDF } from '../lib/pdfExport';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
const SHIFT_CODES: Record<string, { start: string, end: string, label: string }> = {
  'A': { start: '08:00', end: '16:00', label: 'A Vardiyası' },
  'B': { start: '16:00', end: '00:00', label: 'B Vardiyası' },
  'C': { start: '00:00', end: '08:00', label: 'C Vardiyası' },
  'D': { start: '11:00', end: '19:00', label: 'D Vardiyası' },
  'E': { start: '09:00', end: '17:00', label: 'E Vardiyası' },
  'F': { start: '18:00', end: '02:00', label: 'F Vardiyası' },
  'G': { start: '10:00', end: '18:00', label: 'G Vardiyası' },
  'H': { start: '05:30', end: '13:30', label: 'H Vardiyası' },
  'I': { start: '12:00', end: '23:00', label: 'I Vardiyası' },
  'J': { start: '06:00', end: '14:00', label: 'J Vardiyası' },
  'K': { start: '14:00', end: '22:00', label: 'K Vardiyası' },
  'L': { start: '12:00', end: '20:00', label: 'L Vardiyası' },
  'M': { start: '12:00', end: '01:00', label: 'M Vardiyası' },
  'N': { start: '15:00', end: '23:00', label: 'N Vardiyası' },
  'P': { start: '20:00', end: '04:00', label: 'P Vardiyası' },
  'R': { start: '19:30', end: '03:00', label: 'R Vardiyası' },
  'T': { start: '17:00', end: '01:00', label: 'T Vardiyası' },
  'OFF': { start: '00:00', end: '00:00', label: 'OFF Vardiyası' },
  'Üİ': { start: '00:00', end: '00:00', label: 'Ücretli/Ücretsiz İzin' }
};


export function PastOperations() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isManager = user?.role === 'Admin' || user?.role === 'Ses & Işık Müdürü' || user?.role === 'Etkinlik Müdürü' || user?.role === 'Eğlence Müdürü' || user?.role === 'Eğlence Müdürü Asistanı';

  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [viewedMonth, setViewedMonth] = useState<Date>(new Date());
  
  // Data for the selected date
  const [shifts, setShifts] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [areas, setAreas] = useState<any[]>([]);
  const [dailyNotes, setDailyNotes] = useState<any[]>([]);
  const [issues, setIssues] = useState<any[]>([]);
  
  // Month-wide summary data for calendar dot indicators
  const [monthShifts, setMonthShifts] = useState<any[]>([]);
  const [monthTasks, setMonthTasks] = useState<any[]>([]);
  const [monthEvents, setMonthEvents] = useState<any[]>([]);
  
  // UI States
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedStaff, setSelectedStaff] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState<'ops' | 'tasks' | 'staff'>('ops');

  const canEditFuture = isManager;

  // New Modals and Form States
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [eventFormData, setEventFormData] = useState({ title: '', time: '20:00', type: 'Etkinlik', area_id: 'genel-alan', notes: '' });
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [creationType, setCreationType] = useState<'manuel' | 'standard'>('manuel');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [standardTemplates, setStandardTemplates] = useState<any[]>([]);

  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);
  const [shiftFormData, setShiftFormData] = useState({ name: '', startTime: '09:00', endTime: '18:00', assignees: [] as string[] });
  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);

  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskAssignStaff, setTaskAssignStaff] = useState<any | null>(null);
  const [taskAssignShift, setTaskAssignShift] = useState<any | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskTargetTime, setTaskTargetTime] = useState('');
  const [taskAreaId, setTaskAreaId] = useState('genel-alan');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);

  // Event Mutators
  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasMarker = editingEventId 
      ? events.find(ev => ev.id === editingEventId)?.notes?.includes('__CLONED_FROM_STANDARD__') 
      : (creationType === 'standard');

    const payload = {
      title: eventFormData.title,
      time: eventFormData.time,
      type: eventFormData.type,
      area_id: eventFormData.area_id === 'genel-alan' ? null : (eventFormData.area_id || null),
      notes: eventFormData.notes + (hasMarker ? '\n\n__CLONED_FROM_STANDARD__' : ''),
      is_standard: false,
      date: selectedDateStr,
      status: 'Active'
    };

    try {
      if (editingEventId) {
        await supabase.from('events').update(payload).eq('id', editingEventId);
      } else {
        const { data: newEvent, error: eventErr } = await supabase
          .from('events')
          .insert([payload])
          .select()
          .single();

        if (eventErr) throw eventErr;

        if (newEvent && creationType === 'standard' && selectedTemplateId) {
          setIsLoading(true);
          // 2. Clone Checklist items from standard event checklist (if exists)
          const { data: standardChecklists } = await supabase
            .from('checklists')
            .select('*')
            .eq('event_id', selectedTemplateId);

          if (standardChecklists && standardChecklists.length > 0) {
            await supabase
              .from('checklists')
              .insert([{
                event_id: newEvent.id,
                title: standardChecklists[0].title || 'Saha Hazırlık Kontrol Listesi',
                items: standardChecklists[0].items || []
              }]);
          }

          // 3. Clone Riders and Rider Items
          const { data: standardRiders } = await supabase
            .from('riders')
            .select('*')
            .eq('event_id', selectedTemplateId);

          if (standardRiders && standardRiders.length > 0) {
            const { data: newRider } = await supabase
              .from('riders')
              .insert([{
                event_id: newEvent.id,
                title: standardRiders[0].title || 'Standart Rider',
                is_template: false
              }])
              .select()
              .single();

            if (newRider) {
              const { data: standardRiderItems } = await supabase
                .from('rider_items')
                .select('*')
                .eq('rider_id', standardRiders[0].id);

              if (standardRiderItems && standardRiderItems.length > 0) {
                const newRiderItems = standardRiderItems.map(item => ({
                  rider_id: newRider.id,
                  category: item.category,
                  inventory_id: item.inventory_id,
                  custom_item: item.custom_item,
                  quantity: item.quantity,
                  notes: item.notes,
                  is_optional: item.is_optional,
                  priority: item.priority,
                  status: item.status
                }));

                await supabase.from('rider_items').insert(newRiderItems);
              }
            }
          }

          // 4. Clone Tasks
          const { data: standardTasks } = await supabase
            .from('tasks')
            .select('*')
            .eq('event_id', selectedTemplateId);

          if (standardTasks && standardTasks.length > 0) {
            const newTasks = standardTasks.map(task => ({
              event_id: newEvent.id,
              title: task.title,
              description: task.description,
              status: task.status,
              assignee_id: task.assignee_id,
              target_time: task.target_time,
              created_by: user?.id || null,
              priority: task.priority || 'Normal'
            }));

            await supabase.from('tasks').insert(newTasks);
          }

          // 5. Clone Attachments
          const { data: standardAttachments } = await supabase
            .from('event_attachments')
            .select('*')
            .eq('event_id', selectedTemplateId);

          if (standardAttachments && standardAttachments.length > 0) {
            const newAttachments = standardAttachments.map(att => ({
              event_id: newEvent.id,
              file_name: att.file_name,
              file_url: att.file_url,
              file_type: att.file_type,
              uploaded_by: att.uploaded_by
            }));

            await supabase.from('event_attachments').insert(newAttachments);
          }
        }
      }
      setIsEventModalOpen(false);
      fetchDailyData();
      fetchMonthSummaryData();
    } catch (err) {
      console.error("Event save error:", err);
      alert("Etkinlik şablonu kopyalanırken hata oluştu.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    if (confirm('Bu etkinliği silmek istediğinize emin misiniz?')) {
      try {
        await supabase.from('events').delete().eq('id', eventId);
        fetchDailyData();
        fetchMonthSummaryData();
      } catch (err) {
        console.error("Event delete error:", err);
      }
    }
  };

  // Shift Mutators
  const handleSaveShift = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: shiftFormData.name,
      start_time: shiftFormData.startTime ? `${shiftFormData.startTime}:00` : null,
      end_time: shiftFormData.endTime ? `${shiftFormData.endTime}:00` : null,
      assignees: shiftFormData.assignees,
      date: selectedDateStr
    };

    try {
      if (editingShiftId) {
        await supabase.from('shifts').update(payload).eq('id', editingShiftId);
      } else {
        await supabase.from('shifts').insert([payload]);
      }
      setIsShiftModalOpen(false);
      fetchDailyData();
      fetchMonthSummaryData();
    } catch (err) {
      console.error("Shift save error:", err);
    }
  };

  const handleDeleteShift = async (shiftId: string) => {
    if (confirm('Bu vardiyayı iptal etmek istediğinize emin misiniz?')) {
      try {
        await supabase.from('shifts').delete().eq('id', shiftId);
        fetchDailyData();
        fetchMonthSummaryData();
      } catch (err) {
        console.error("Shift delete error:", err);
      }
    }
  };

  // Task Mutators for Clicked Staff inside Shift
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskAssignStaff || !taskAssignShift) return;

    const payload: any = {
      title: taskTitle,
      description: taskDescription,
      target_time: taskTargetTime ? `${taskTargetTime}:00` : null,
      assignee_id: taskAssignStaff.id,
      shift_id: taskAssignShift.id,
      area_id: taskAreaId === 'genel-alan' ? null : (taskAreaId || null),
      status: 'Todo',
      priority: 'Normal'
    };

    try {
      if (editingTaskId) {
        await supabase.from('tasks').update(payload).eq('id', editingTaskId);
      } else {
        await supabase.from('tasks').insert([{
          ...payload,
          created_by: user?.id || null
        }]);
      }
      setTaskTitle('');
      setTaskDescription('');
      setTaskTargetTime('');
      setTaskAreaId('genel-alan');
      setEditingTaskId(null);
      
      fetchDailyData();
    } catch (err) {
      console.error("Task save error:", err);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (confirm('Bu görevi silmek istediğinize emin misiniz?')) {
      try {
        await supabase.from('tasks').delete().eq('id', taskId);
        fetchDailyData();
      } catch (err) {
        console.error("Task deletion error:", err);
      }
    }
  };

  const selectedDateStr = `${selectedDate.getFullYear()}-${(selectedDate.getMonth() + 1).toString().padStart(2, '0')}-${selectedDate.getDate().toString().padStart(2, '0')}`;

  // Fetch data on date or viewed month change
  useEffect(() => {
    fetchDailyData();
  }, [selectedDate]);

  useEffect(() => {
    fetchMonthSummaryData();
  }, [viewedMonth]);

  const fetchMonthSummaryData = async () => {
    const year = viewedMonth.getFullYear();
    const month = viewedMonth.getMonth();
    const firstDayStr = `${year}-${(month + 1).toString().padStart(2, '0')}-01`;
    const lastDay = new Date(year, month + 1, 0).getDate();
    const lastDayStr = `${year}-${(month + 1).toString().padStart(2, '0')}-${lastDay.toString().padStart(2, '0')}`;

    try {
      const { data: mShifts } = await supabase.from('shifts').select('id, date').gte('date', firstDayStr).lte('date', lastDayStr);
      const { data: mEvents } = await supabase.from('events').select('id, date, is_standard, day_of_week, week_cycle');
      const { data: mTasks } = await supabase.from('tasks').select('id, created_at, shift_id, event_id');

      if (mShifts) setMonthShifts(mShifts);
      if (mEvents) setMonthEvents(mEvents);
      if (mTasks) setMonthTasks(mTasks);
    } catch (err) {
      console.error("Error fetching month summary:", err);
    }
  };

  const fetchDailyData = async () => {
    setIsLoading(true);
    try {
      const now = selectedDate;
      const todayStr = selectedDateStr;
      const todayDay = now.getDay();

      // Week Cycle Calculation
      const refDate = new Date('2024-01-01');
      refDate.setHours(0, 0, 0, 0);
      const nowCopy = new Date(now);
      nowCopy.setHours(0, 0, 0, 0);
      const dayDiff = Math.floor((nowCopy.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24));
      const weeksSinceRef = Math.floor(dayDiff / 7);
      const cycle = (weeksSinceRef % 2) === 0 ? 1 : 2;

      // 1. Fetch from Supabase
      const { data: shiftList } = await supabase.from('shifts').select('*').eq('date', todayStr);
      const { data: taskList } = await supabase.from('tasks').select('*');
      const { data: profileList } = await supabase.from('profiles').select('*');
      const { data: eventList } = await supabase.from('events').select('*');
      const { data: areaList } = await supabase.from('areas').select('*');
      const { data: issueList } = await supabase.from('issue_reports').select('*');
      const { data: notesData } = await supabase.from('daily_notes').select('*').eq('date', todayStr).order('created_at', { ascending: false });

      const mappedEventList = eventList?.map(e => ({
        ...e,
        area_id: e.area_id || 'genel-alan'
      })) || [];

      const mappedTaskList = taskList?.map(t => ({
        ...t,
        area_id: t.area_id || 'genel-alan'
      })) || [];

      if (profileList) setProfiles(profileList);
      if (areaList) setAreas([...areaList, { id: 'genel-alan', name: 'Genel Alan', active: true }]);
      if (shiftList) setShifts(shiftList);
      if (eventList) {
        const templates = eventList.filter(e => e.is_standard);
        setStandardTemplates(templates);
      }

      // 2. Filter Events for Selected Date
      let dailyEvents: any[] = [];
      if (mappedEventList) {
        // First get all custom (non-standard) events for this date
        const customEvents = mappedEventList.filter(e => !e.is_standard && e.date === todayStr);
        
        // Then get standard events, but exclude those that have a custom clone for today
        const standardEvents = mappedEventList.filter(e => {
          if (!e.is_standard) return false;
          
          // Match standard event recurrence
          const matchesRecurrence = e.day_of_week === todayDay && (e.week_cycle === 0 || e.week_cycle === cycle);
          if (!matchesRecurrence) return false;
          
          // Exclude if a custom clone already exists with the same title/time/etc. on this date
          const hasClone = customEvents.some(ce => ce.title === e.title && ce.time === e.time);
          return !hasClone;
        });

        dailyEvents = [...customEvents, ...standardEvents];
        const sortedEvents = dailyEvents.sort((a, b) => (a.time || '').localeCompare(b.time || ''));
        setEvents(sortedEvents);
      }

      // 3. Filter Tasks for Selected Date
      if (mappedTaskList) {
        const shiftIds = shiftList?.map(s => s.id) || [];
        const filteredTasks = mappedTaskList.filter(t => {
          if (t.shift_id && shiftIds.includes(t.shift_id)) return true;
          if (t.event_id && mappedEventList) {
            const event = mappedEventList.find(e => e.id === t.event_id);
            if (event) {
              if (event.is_standard) {
                return event.day_of_week === todayDay && (event.week_cycle === 0 || event.week_cycle === cycle);
              } else {
                return event.date === todayStr;
              }
            }
          }
          if (!t.shift_id && !t.event_id) {
            return t.created_at?.startsWith(todayStr);
          }
          return false;
        });
        setTasks(filteredTasks);
      }

      // 4. Daily Notes List
      if (notesData) {
        setDailyNotes(notesData);
      } else {
        setDailyNotes([]);
      }

      // 5. Filter Issues Reported on Selected Date
      if (issueList) {
        const dailyIssues = issueList.filter(i => i.created_at?.startsWith(todayStr));
        setIssues(dailyIssues);
      }

    } catch (err) {
      console.error("Error fetching daily data:", err);
    }
    setIsLoading(false);
  };

  const handleDownloadDailyReport = () => {
    const formattedDate = `${selectedDate.getDate()} ${turkishMonths[selectedDate.getMonth()]} ${selectedDate.getFullYear()}`;
    exportDailyReportPDF(
      formattedDate,
      shifts,
      tasks,
      events,
      areas,
      issues,
      dailyNotes,
      profiles
    );
  };

  // Helper calculations for calendar
  const getDaysInMonth = (year: number, month: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (year: number, month: number) => {
    const day = new Date(year, month, 1).getDay();
    // 0 = Sunday, 1 = Monday... adjust so Monday = 0
    return day === 0 ? 6 : day - 1;
  };

  const handlePrevMonth = () => {
    setViewedMonth(new Date(viewedMonth.getFullYear(), viewedMonth.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setViewedMonth(new Date(viewedMonth.getFullYear(), viewedMonth.getMonth() + 1, 1));
  };

  const selectDateHandler = (day: number) => {
    setSelectedDate(new Date(viewedMonth.getFullYear(), viewedMonth.getMonth(), day));
  };

  // Check what activities are present on a specific calendar day (for dots)
  const getDayActivities = (day: number) => {
    const year = viewedMonth.getFullYear();
    const month = viewedMonth.getMonth();
    const dateStr = `${year}-${(month + 1).toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
    const dateObj = new Date(year, month, day);
    const dayOfWeek = dateObj.getDay();

    // Week Cycle Calculation for this calendar day
    const refDate = new Date('2024-01-01');
    refDate.setHours(0,0,0,0);
    const dateCopy = new Date(dateObj);
    dateCopy.setHours(0,0,0,0);
    const dayDiff = Math.floor((dateCopy.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24));
    const weeksSinceRef = Math.floor(dayDiff / 7);
    const cycle = (weeksSinceRef % 2) === 0 ? 1 : 2;

    const hasShift = monthShifts.some(s => s.date === dateStr);
    
    // Check repeating or manual events
    const hasEvent = monthEvents.some(e => {
      if (e.is_standard) {
        return e.day_of_week === dayOfWeek && (e.week_cycle === 0 || e.week_cycle === cycle);
      } else {
        return e.date === dateStr;
      }
    });

    // Check tasks created or linked to shifts on that date
    const shiftsOnDate = monthShifts.filter(s => s.date === dateStr).map(s => s.id);
    const eventsOnDate = monthEvents.filter(e => {
      if (e.is_standard) {
        return e.day_of_week === dayOfWeek && (e.week_cycle === 0 || e.week_cycle === cycle);
      } else {
        return e.date === dateStr;
      }
    }).map(e => e.id);

    const hasTask = monthTasks.some(t => {
      if (t.shift_id && shiftsOnDate.includes(t.shift_id)) return true;
      if (t.event_id && eventsOnDate.includes(t.event_id)) return true;
      if (!t.shift_id && !t.event_id && t.created_at?.startsWith(dateStr)) return true;
      return false;
    });

    return { hasShift, hasEvent, hasTask };
  };

  // Perform Calculations for stats
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => t.status === 'Done').length;
  const delayedTasks = tasks.filter(t => t.status === 'Delayed').length;
  const successRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  
  // Calculate active staff list and their stats on selectedDate
  const activeRoles = ['Ekip Personeli', 'Asistan', 'Ses & Işık Müdürü', 'Ses & Işık Müdür Yardımcısı', 'Sahne Müdürü', 'Işık Şefi', 'Ses Şefi', 'Eğlence Müdürü', 'Eğlence Müdürü Asistanı'];
  const staffPerformanceList = profiles
    .filter(p => activeRoles.includes(p.role))
    .map(p => {
      // Find tasks assigned to this person on this date
      const staffTasks = tasks.filter(t => t.assignee_id === p.id);
      const totalStaffTasks = staffTasks.length;
      const staffCompleted = staffTasks.filter(t => t.status === 'Done').length;
      const staffDelayed = staffTasks.filter(t => t.status === 'Delayed').length;
      
      const staffIssues = issues.filter(i => i.reported_by === p.id).length;
      const rate = totalStaffTasks > 0 ? Math.round((staffCompleted / totalStaffTasks) * 100) : 0;
      
      // Daily KPI Puanlama
      // 10 puan her tamamlanan görev için
      // 5 puan her bildirilen arıza/bakım bildirimi için
      // Başarı oranının yarısı kadar bonus puan
      const score = (staffCompleted * 10) + (staffIssues * 5) + (rate / 2);

      // Check if they had a shift today
      const hasShiftToday = shifts.some(s => s.assignees?.includes(p.id));

      return {
        ...p,
        totalTasks: totalStaffTasks,
        completed: staffCompleted,
        delayed: staffDelayed,
        issuesReported: staffIssues,
        successRate: rate,
        score: Math.round(score),
        hasShift: hasShiftToday,
        tasksList: staffTasks
      };
    })
    .filter(s => s.hasShift || s.totalTasks > 0 || s.issuesReported > 0)
    .sort((a, b) => b.score - a.score);

  // Month names for Turkish
  const turkishMonths = [
    "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
    "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
  ];

  // Render Calendar Cells
  const renderCalendar = () => {
    const year = viewedMonth.getFullYear();
    const month = viewedMonth.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month);
    
    const cells = [];
    
    // Empty cells before the 1st of month
    for (let i = 0; i < firstDay; i++) {
      cells.push(<div key={`empty-${i}`} className="h-10 sm:h-12 w-full rounded-2xl bg-transparent"></div>);
    }

    // Day cells
    for (let day = 1; day <= daysInMonth; day++) {
      const isSelected = selectedDate.getDate() === day && 
                         selectedDate.getMonth() === month && 
                         selectedDate.getFullYear() === year;
      
      const isToday = new Date().getDate() === day && 
                      new Date().getMonth() === month && 
                      new Date().getFullYear() === year;

      const { hasShift, hasEvent, hasTask } = getDayActivities(day);

      cells.push(
        <button
          key={`day-${day}`}
          onClick={() => selectDateHandler(day)}
          className={`h-10 sm:h-12 w-full rounded-2xl flex flex-col items-center justify-between py-1.5 transition-all duration-300 font-extrabold text-[13px] relative cursor-pointer group active:scale-90 ${
            isSelected 
              ? 'bg-primary text-white shadow-md shadow-primary/30 scale-105' 
              : isToday 
                ? 'bg-slate-100 text-primary dark:bg-slate-800 border border-primary/20 hover:bg-slate-200 dark:hover:bg-slate-700'
                : 'bg-transparent text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <span>{day}</span>
          <div className="flex gap-0.5 justify-center w-full mt-0.5 h-1">
            {hasEvent && <span className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-emerald-500'}`} />}
            {hasShift && <span className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-blue-500'}`} />}
            {hasTask && <span className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-primary'}`} />}
          </div>
        </button>
      );
    }

    return cells;
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-[var(--card)] p-6 rounded-3xl border border-[var(--border)] shadow-sm gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3">
            <Activity className="text-primary w-8 h-8" /> Operasyonlar
          </h1>
          <p className="text-slate-500 mt-2 font-medium">
            Seçilen gündeki tüm operasyonel hareketleri, görev başarılarını ve personel KPI puanlarını inceleyin.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <button 
             onClick={handleDownloadDailyReport}
             className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-primary hover:bg-primary/95 text-white font-extrabold text-xs uppercase tracking-wider px-5 py-3.5 rounded-2xl shadow-lg shadow-primary/20 hover:scale-[1.03] active:scale-95 transition-all cursor-pointer border border-primary/20 h-12"
             title="Seçilen Günün Operasyon Raporunu PDF Olarak İndir"
          >
             <FileText className="w-4 h-4" /> Gün Raporu PDF Al
          </button>
          <div className="flex-1 md:flex-none flex items-center justify-center gap-3 bg-slate-50 dark:bg-slate-900 border border-[var(--border)] px-5 rounded-2xl shadow-inner font-extrabold text-sm text-slate-800 dark:text-slate-200 h-12">
            <CalendarIcon className="w-4 h-4 text-primary" />
            <span>{selectedDate.getDate()} {turkishMonths[selectedDate.getMonth()]} {selectedDate.getFullYear()}</span>
          </div>
        </div>
      </div>

      {/* Grid Layout: Left (Calendar & Notes) | Right (Stats & Lists) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
        
        {/* LEFT COLUMN (4 spans) */}
        <div className="xl:col-span-4 space-y-6">
          {/* Custom Calendar Card */}
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-800 dark:text-white flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-primary" /> Takvim Gezgini
              </h3>
              <div className="flex items-center gap-1">
                <button 
                  onClick={handlePrevMonth} 
                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all active:scale-90"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-black text-slate-800 dark:text-white px-2">
                  {turkishMonths[viewedMonth.getMonth()]} {viewedMonth.getFullYear()}
                </span>
                <button 
                  onClick={handleNextMonth} 
                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all active:scale-90"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Weekdays Row */}
            <div className="grid grid-cols-7 gap-1 text-center font-black text-[10px] text-slate-400 dark:text-slate-500 uppercase tracking-widest border-b border-[var(--border)] pb-2">
              <div>Pzt</div>
              <div>Sal</div>
              <div>Çar</div>
              <div>Per</div>
              <div>Cum</div>
              <div>Cmt</div>
              <div>Paz</div>
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1.5 pt-1">
              {renderCalendar()}
            </div>

            {/* Calendar Dot Legend */}
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-4 border-t border-[var(--border)] text-[9px] font-black text-slate-400 uppercase tracking-widest">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" /> Etkinlikler
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-500" /> Vardiyalar
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-primary" /> Görevler
              </span>
            </div>
          </div>

          {/* Saha Operasyon Notu Card */}
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-6 shadow-sm space-y-4 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-bl-full -z-10 group-hover:scale-110 transition-transform duration-500" />
            <h3 className="font-extrabold text-slate-800 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" /> Saha Operasyon Notları ({dailyNotes.length})
            </h3>
            {dailyNotes.length > 0 ? (
              <div className="space-y-4 max-h-[350px] overflow-y-auto pr-1">
                {dailyNotes.map(note => {
                  const author = profiles.find(p => p.id === note.created_by);
                  const authorText = author 
                    ? ((author.role === 'Etkinlik Koordinatörü' || author.role === 'Etkinlik Müdürü' || author.role === 'Asistan')
                      ? 'Sistem'
                      : `${author.full_name} (${author.role})`)
                    : 'Sistem';
                  return (
                    <div key={note.id} className="space-y-3 bg-slate-50 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl relative overflow-hidden">
                      <div className="flex justify-between items-center text-[9px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800 pb-1.5 mb-1.5">
                        <span>Operasyon Notu</span>
                        <span>{new Date(note.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 italic font-medium">
                        "{note.content}"
                      </p>
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-primary font-black text-[8px]">
                          {authorText.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-[9px] font-black text-slate-800 dark:text-white">{authorText}</p>
                          <p className="text-[7px] font-black text-slate-400 uppercase tracking-wider">YAYINLAYAN</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-400 font-medium italic text-center py-6">
                Bu gün için herhangi bir saha operasyon notu girilmemiş.
              </p>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (8 spans) */}
        <div className="xl:col-span-8 space-y-8">
          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard 
              title="Gerçekleşen Etkinlik" 
              value={events.length} 
              icon={<Award className="w-5 h-5 text-emerald-500" />} 
            />
            <StatCard 
              title="Tamamlanan Görev" 
              value={completedTasks} 
              icon={<CheckCircle2 className="w-5 h-5 text-green-500" />} 
              trend={`${totalTasks} Toplam`} 
              trendUp={true}
            />
            <StatCard 
              title="Geciken Görev" 
              value={delayedTasks} 
              icon={<AlertCircle className="w-5 h-5 text-red-500" />} 
              trend={`${issues.length} Bildirilen Arıza`} 
              trendUp={false}
            />
            <StatCard 
              title="Ortalama Başarı" 
              value={`${successRate}%`} 
              icon={<TrendingUp className="w-5 h-5 text-primary" />} 
              trend={successRate >= 80 ? 'Mükemmel' : successRate >= 50 ? 'Başarılı' : 'Geliştirilmeli'}
              trendUp={successRate >= 70}
            />
          </div>

          {/* Navigation Tabs */}
          <div className="flex border-b border-[var(--border)]">
            <button
              onClick={() => setActiveTab('ops')}
              className={`pb-4 px-6 font-extrabold text-sm uppercase tracking-wider relative transition-all duration-300 ${
                activeTab === 'ops' 
                  ? 'text-primary' 
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              Operasyonlar & Vardiyalar ({events.length + shifts.length})
              {activeTab === 'ops' && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-t-full" />
              )}
            </button>
            <button
              onClick={() => setActiveTab('tasks')}
              className={`pb-4 px-6 font-extrabold text-sm uppercase tracking-wider relative transition-all duration-300 ${
                activeTab === 'tasks' 
                  ? 'text-primary' 
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              Yapılan Görevler ({totalTasks})
              {activeTab === 'tasks' && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-t-full" />
              )}
            </button>
            <button
              onClick={() => setActiveTab('staff')}
              className={`pb-4 px-6 font-extrabold text-sm uppercase tracking-wider relative transition-all duration-300 ${
                activeTab === 'staff' 
                  ? 'text-primary' 
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              Personel KPI & Skor ({staffPerformanceList.length})
              {activeTab === 'staff' && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-t-full" />
              )}
            </button>
          </div>

          {/* TAB 1: OPERATIONS & SHIFTS */}
          {activeTab === 'ops' && (
            <div className="space-y-6">
              {isLoading ? (
                <div className="p-8 text-center animate-pulse">Yükleniyor...</div>
              ) : events.length === 0 && shifts.length === 0 ? (
                <div className="bg-[var(--card)] border border-[var(--border)] p-12 rounded-3xl text-center">
                  <p className="text-slate-400 italic font-medium">Bu günde herhangi bir etkinlik veya vardiya bulunamadı.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Events Section */}
                  <div className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-3xl shadow-sm space-y-4">
                    <h3 className="text-lg font-black tracking-tight flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Award className="w-5 h-5 text-emerald-500" /> Günün Etkinlikleri ({events.length})
                      </div>
                      {canEditFuture && (
                        <button 
                          type="button"
                          onClick={() => {
                            setCreationType('manuel');
                            setSelectedTemplateId('');
                            setEventFormData({ title: '', time: '20:00', type: 'Etkinlik', area_id: 'genel-alan', notes: '' });
                            setEditingEventId(null);
                            setIsEventModalOpen(true);
                          }}
                          className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold uppercase tracking-wider px-3.5 py-2 rounded-xl transition-all cursor-pointer shadow-sm hover:scale-105 active:scale-95 shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" /> Ekle
                        </button>
                      )}
                    </h3>
                    <div className="space-y-3">
                      {events.map(event => {
                        const area = areas.find(a => a.id === event.area_id);
                        return (
                          <div 
                            key={event.id}
                            onClick={async () => {
                              if (canEditFuture) {
                                if (event.is_standard) {
                                  try {
                                    setIsLoading(true);
                                    // 1. Create the new custom daily event
                                    const { data: newEvent, error: eventErr } = await supabase
                                      .from('events')
                                      .insert([{
                                        title: event.title,
                                        time: event.time,
                                        type: event.type,
                                        area_id: event.area_id === 'genel-alan' ? null : (event.area_id || null),
                                        notes: (event.notes || '') + '\n\n__CLONED_FROM_STANDARD__',
                                        is_standard: false,
                                        date: selectedDateStr,
                                        status: 'Active'
                                      }])
                                      .select()
                                      .single();

                                    if (eventErr) throw eventErr;

                                    if (newEvent) {
                                      // 2. Clone Checklist items from standard event checklist (if exists)
                                      const { data: standardChecklists } = await supabase
                                        .from('checklists')
                                        .select('*')
                                        .eq('event_id', event.id);

                                      if (standardChecklists && standardChecklists.length > 0) {
                                        await supabase
                                          .from('checklists')
                                          .insert([{
                                            event_id: newEvent.id,
                                            title: standardChecklists[0].title || 'Saha Hazırlık Kontrol Listesi',
                                            items: standardChecklists[0].items || []
                                          }]);
                                      }

                                      // 3. Clone Riders and Rider Items
                                      const { data: standardRiders } = await supabase
                                        .from('riders')
                                        .select('*')
                                        .eq('event_id', event.id);

                                      if (standardRiders && standardRiders.length > 0) {
                                        const { data: newRider } = await supabase
                                          .from('riders')
                                          .insert([{
                                            event_id: newEvent.id,
                                            title: standardRiders[0].title || 'Standart Rider',
                                            is_template: false
                                          }])
                                          .select()
                                          .single();

                                        if (newRider) {
                                          const { data: standardRiderItems } = await supabase
                                            .from('rider_items')
                                            .select('*')
                                            .eq('rider_id', standardRiders[0].id);

                                          if (standardRiderItems && standardRiderItems.length > 0) {
                                            const newRiderItems = standardRiderItems.map(item => ({
                                              rider_id: newRider.id,
                                              category: item.category,
                                              inventory_id: item.inventory_id,
                                              custom_item: item.custom_item,
                                              quantity: item.quantity,
                                              notes: item.notes,
                                              is_optional: item.is_optional,
                                              priority: item.priority,
                                              status: item.status
                                            }));

                                            await supabase.from('rider_items').insert(newRiderItems);
                                          }
                                        }
                                      }

                                      // 4. Clone Tasks
                                      const { data: standardTasks } = await supabase
                                        .from('tasks')
                                        .select('*')
                                        .eq('event_id', event.id);

                                      if (standardTasks && standardTasks.length > 0) {
                                        const newTasks = standardTasks.map(task => ({
                                          event_id: newEvent.id,
                                          title: task.title,
                                          description: task.description,
                                          status: task.status,
                                          assignee_id: task.assignee_id,
                                          target_time: task.target_time,
                                          created_by: user?.id || null,
                                          priority: task.priority || 'Normal'
                                        }));

                                        await supabase.from('tasks').insert(newTasks);
                                      }

                                      // 5. Clone Attachments
                                      const { data: standardAttachments } = await supabase
                                        .from('event_attachments')
                                        .select('*')
                                        .eq('event_id', event.id);

                                      if (standardAttachments && standardAttachments.length > 0) {
                                        const newAttachments = standardAttachments.map(att => ({
                                          event_id: newEvent.id,
                                          file_name: att.file_name,
                                          file_url: att.file_url,
                                          file_type: att.file_type,
                                          uploaded_by: att.uploaded_by
                                        }));

                                        await supabase.from('event_attachments').insert(newAttachments);
                                      }

                                      // Navigate to the newly created daily event details
                                      navigate(`/events/${newEvent.id}`);
                                    }
                                  } catch (err) {
                                    console.error("Error cloning event:", err);
                                    alert("Etkinlik kopyalanırken bir hata oluştu.");
                                  } finally {
                                    setIsLoading(false);
                                  }
                                } else {
                                  // Already a custom daily event, navigate directly
                                  navigate(`/events/${event.id}`);
                                }
                              }
                            }}
                            className={`p-4 bg-slate-50/50 dark:bg-slate-900/10 border border-slate-100 dark:border-slate-800/80 rounded-2xl flex items-center justify-between transition-all group ${
                              canEditFuture ? 'cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/40 hover:border-emerald-500/30' : ''
                            }`}
                          >
                            <div className="flex-1 min-w-0">
                              <h4 className={`font-extrabold text-sm text-slate-800 dark:text-white transition-colors ${canEditFuture ? 'group-hover:text-primary' : ''}`}>{event.title}</h4>
                              <div className="flex items-center gap-3 mt-1.5 text-[10px] text-slate-400 font-bold">
                                <span className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" /> {event.time || 'Belirsiz Saat'}
                                </span>
                                {area && (
                                  <span className="flex items-center gap-1">
                                    <MapPin className="w-3 h-3" /> {area.name}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0 ml-3" onClick={e => e.stopPropagation()}>
                              <span className={`px-2 py-0.5 text-[8px] font-black uppercase rounded ${
                                (event.is_standard || event.notes?.includes('__CLONED_FROM_STANDARD__'))
                                ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' 
                                : 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
                              }`}>
                                {(event.is_standard || event.notes?.includes('__CLONED_FROM_STANDARD__')) ? 'Standart' : 'Özel'}
                              </span>
                              {canEditFuture && (
                                <>
                                  <button 
                                    type="button"
                                    onClick={() => {
                                      const cleanNotes = (notes: string) => {
                                        return (notes || '').replace(/\s*__CLONED_FROM_STANDARD__\s*/g, '').trim();
                                      };
                                      setEventFormData({
                                        title: event.title,
                                        time: event.time || '',
                                        type: event.type || '',
                                        area_id: event.area_id || '',
                                        notes: cleanNotes(event.notes)
                                      });
                                      setEditingEventId(event.id);
                                      setIsEventModalOpen(true);
                                    }}
                                    className="p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-primary/10 hover:text-primary rounded-lg text-slate-500 transition-colors"
                                    title="Etkinliği Düzenle"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>
                                  <button 
                                    type="button"
                                    onClick={() => handleDeleteEvent(event.id)}
                                    className="p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/20 hover:text-red-600 rounded-lg text-slate-500 transition-colors"
                                    title="Etkinliği Sil"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Shifts Section */}
                  <div className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-3xl shadow-sm space-y-4">
                    <h3 className="text-lg font-black tracking-tight flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Users className="w-5 h-5 text-blue-500" /> Aktif Vardiyalar ({shifts.length})
                      </div>
                      {canEditFuture && (
                        <button 
                          type="button"
                          onClick={() => {
                            setShiftFormData({ name: '', startTime: '09:00', endTime: '18:00', assignees: [] });
                            setEditingShiftId(null);
                            setIsShiftModalOpen(true);
                          }}
                          className="flex items-center gap-1.5 bg-blue-500 hover:bg-blue-600 text-white text-xs font-extrabold uppercase tracking-wider px-3.5 py-2 rounded-xl transition-all cursor-pointer shadow-sm hover:scale-105 active:scale-95 shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" /> Ekle
                        </button>
                      )}
                    </h3>
                    <div className="space-y-3">
                      {shifts.map(shift => {
                        const shiftStaff = profiles.filter(p => shift.assignees?.includes(p.id));
                        const isOff = shift.name === 'OFF Vardiyası' || shift.name === 'OFF' || shift.name.toLowerCase().includes('off');
                        const isLeave = shift.name === 'Ücretli/Ücretsiz İzin' || shift.name === 'Üİ Vardiyası' || shift.name === 'Üİ' || shift.name.toLowerCase().includes('üi') || shift.name.toLowerCase().includes('izin') || shift.name.toLowerCase().includes('ücretli');
                        const isLeaveOrOff = isOff || isLeave;

                        let cardClass = "p-4 bg-slate-50/50 dark:bg-slate-900/10 border border-slate-100 dark:border-slate-800/80 rounded-2xl space-y-3";
                        if (isOff) {
                          cardClass = "p-4 bg-red-50/70 dark:bg-red-950/10 border border-red-200 dark:border-red-900/50 rounded-2xl space-y-3";
                        } else if (isLeave) {
                          cardClass = "p-4 bg-yellow-50/70 dark:bg-yellow-950/10 border border-yellow-200 dark:border-yellow-900/50 rounded-2xl space-y-3";
                        }

                        return (
                          <div 
                            key={shift.id}
                            className={cardClass}
                          >
                            <div className="flex items-center justify-between">
                              <h4 className={`font-extrabold text-sm ${isOff ? 'text-red-800 dark:text-red-400' : isLeave ? 'text-yellow-800 dark:text-yellow-600' : 'text-slate-800 dark:text-white'}`}>{shift.name || 'Vardiya'}</h4>
                              <div className="flex items-center gap-2">
                                {!isLeaveOrOff && (
                                  <span className="text-[10px] font-black text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded flex items-center gap-1">
                                    <Clock className="w-3 h-3" /> {shift.start_time?.substring(0, 5)} - {shift.end_time?.substring(0, 5)}
                                  </span>
                                )}
                                {canEditFuture && (
                                  <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                                    <button 
                                      type="button"
                                      onClick={() => {
                                        setShiftFormData({
                                          name: shift.name,
                                          startTime: shift.start_time ? shift.start_time.substring(0, 5) : '09:00',
                                          endTime: shift.end_time ? shift.end_time.substring(0, 5) : '18:00',
                                          assignees: shift.assignees || []
                                        });
                                        setEditingShiftId(shift.id);
                                        setIsShiftModalOpen(true);
                                      }}
                                      className="p-1 bg-slate-100 dark:bg-slate-800 hover:bg-primary/10 hover:text-primary rounded-md text-slate-500 transition-colors"
                                      title="Vardiyayı Düzenle"
                                    >
                                      <Edit className="w-3.5 h-3.5" />
                                    </button>
                                    <button 
                                      type="button"
                                      onClick={() => handleDeleteShift(shift.id)}
                                      className="p-1 bg-slate-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/20 hover:text-red-600 rounded-md text-slate-500 transition-colors"
                                      title="Vardiyayı İptal Et"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {shiftStaff.map(staff => {
                                const isClickable = canEditFuture;
                                return (
                                  <span 
                                    key={staff.id}
                                    onClick={() => {
                                      if (isClickable) {
                                        setTaskAssignStaff(staff);
                                        setTaskAssignShift(shift);
                                        setTaskTitle('');
                                        setTaskDescription('');
                                        setTaskTargetTime('');
                                        setTaskAreaId('genel-alan');
                                        setEditingTaskId(null);
                                        setIsTaskModalOpen(true);
                                      }
                                    }}
                                    className={`text-[9px] font-extrabold bg-blue-50 text-blue-600 dark:bg-blue-950/20 dark:text-blue-400 px-2.5 py-1.5 rounded-lg flex items-center gap-1 transition-all ${
                                      isClickable ? 'cursor-pointer hover:bg-blue-100 hover:text-blue-700 active:scale-95 hover:scale-105 shadow-sm' : ''
                                    }`}
                                    title={isClickable ? `${staff.full_name} için görev ata` : undefined}
                                  >
                                    <UserCheck className="w-3 h-3 text-blue-500" />
                                    {staff.full_name}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: TASKS TIMELINE */}
          {activeTab === 'tasks' && (
            <div className="space-y-4">
              {isLoading ? (
                <div className="p-8 text-center animate-pulse">Yükleniyor...</div>
              ) : tasks.length === 0 ? (
                <div className="bg-[var(--card)] border border-[var(--border)] p-12 rounded-3xl text-center">
                  <p className="text-slate-400 italic font-medium">Bu güne ait herhangi bir görev bulunamadı.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {tasks.map(task => {
                    const staff = profiles.find(p => p.id === task.assignee_id);
                    const creator = profiles.find(p => p.id === task.created_by);
                    const event = events.find(e => e.id === task.event_id);
                    const area = areas.find(a => a.id === task.area_id || a.id === event?.area_id);

                    // Determine creator text
                    let creatorText = 'Yönetici (Anlık Atama)';
                    let creatorIcon = <Zap className="w-3.5 h-3.5 text-amber-500" />;
                    if (creator) {
                      creatorText = (creator.role === 'Etkinlik Koordinatörü' || creator.role === 'Etkinlik Müdürü' || creator.role === 'Asistan')
                        ? 'Sistem'
                        : `${creator.full_name} (${creator.role === 'Asistan' ? 'Ekip Personeli' : creator.role})`;
                      creatorIcon = <Users className="w-3.5 h-3.5 text-indigo-500" />;
                    } else if (task.shift_id) {
                      creatorText = 'Vardiya Şablonu (Sistem)';
                      creatorIcon = <Timer className="w-3.5 h-3.5 text-blue-500" />;
                    } else if (task.event_id) {
                      creatorText = `Etkinlik (${event?.title || 'Bağlantılı'})`;
                      creatorIcon = <Zap className="w-3.5 h-3.5 text-emerald-500" />;
                    }

                    return (
                      <div 
                        key={task.id}
                        className="p-5 bg-[var(--card)] border border-[var(--border)] rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 group hover:border-primary/30 transition-all shadow-sm"
                      >
                        <div className="flex items-start gap-4">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            task.status === 'Done' ? 'bg-green-500/10 text-green-500' : 
                            task.status === 'Incomplete' ? 'bg-orange-500/10 text-orange-500' : 
                            task.status === 'Delayed' ? 'bg-red-500/10 text-red-500' : 
                            task.status === 'InProgress' ? 'bg-amber-500/10 text-amber-500' : 'bg-blue-500/10 text-blue-500'
                          }`}>
                            {task.status === 'Done' ? <CheckCircle2 className="w-5 h-5" /> : 
                             task.status === 'Delayed' ? <AlertCircle className="w-5 h-5 animate-pulse" /> : <Clock className="w-5 h-5" />}
                          </div>
                          <div>
                            <h4 className="font-extrabold text-slate-900 dark:text-white">{task.title}</h4>
                            {task.description && (
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 italic">"{task.description}"</p>
                            )}
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-2.5">
                              <span className="text-[9px] font-black bg-slate-100 dark:bg-slate-800 text-slate-500 px-2 py-0.5 rounded flex items-center gap-1">
                                {creatorIcon} {creatorText}
                              </span>
                              {task.target_time && (
                                <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                                  <Clock className="w-3 h-3" /> Bitiş: {task.target_time.substring(0, 5)}
                                </span>
                              )}
                              {area && (
                                <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                                  <MapPin className="w-3 h-3" /> {area.name}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between md:justify-end gap-6 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-800">
                          {/* Who got it */}
                          <div className="text-left md:text-right">
                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">GÖREVLİ</p>
                            <p className="text-xs font-black text-slate-900 dark:text-white mt-0.5">{staff ? staff.full_name : 'Atanmamış'}</p>
                          </div>

                          {/* Status Badge */}
                          <span className={`px-3 py-1 rounded-xl text-[9px] font-black uppercase tracking-wider ${
                            task.status === 'Done' ? 'bg-green-500 text-white shadow-md shadow-green-500/10' :
                            task.status === 'Incomplete' ? 'bg-orange-500 text-white shadow-md shadow-orange-500/10' :
                            task.status === 'Delayed' ? 'bg-red-500 text-white shadow-md shadow-red-500/10 animate-pulse' :
                            task.status === 'InProgress' ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}>
                            {task.status === 'Done' ? 'TAMAMLANDI' : 
                             task.status === 'Incomplete' ? 'EKSİK' : 
                             task.status === 'Delayed' ? 'GECİKTİ' : 
                             task.status === 'InProgress' ? 'SAHADA' : 'YAPILACAK'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: STAFF KPI PERFORMANCE */}
          {activeTab === 'staff' && (
            <div className="space-y-6">
              {isLoading ? (
                <div className="p-8 text-center animate-pulse">Yükleniyor...</div>
              ) : staffPerformanceList.length === 0 ? (
                <div className="bg-[var(--card)] border border-[var(--border)] p-12 rounded-3xl text-center">
                  <p className="text-slate-400 italic font-medium">Bu günde çalışan aktif veya görevli ekip bulunamadı.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {staffPerformanceList.map(staff => (
                    <div 
                      key={staff.id}
                      onClick={() => setSelectedStaff(staff)}
                      className="bg-[var(--card)] border border-[var(--border)] p-5 rounded-3xl flex items-center justify-between hover:border-primary/50 transition-all cursor-pointer active:scale-98 shadow-sm group"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-11 h-11 rounded-full bg-primary/10 flex items-center justify-center text-primary font-black text-xs shrink-0 group-hover:scale-105 transition-transform duration-300">
                          {staff.full_name?.substring(0, 2).toUpperCase() || 'PE'}
                        </div>
                        <div>
                          <h4 className="font-extrabold text-sm text-slate-800 dark:text-white flex items-center gap-2 group-hover:text-primary transition-colors">
                            {staff.full_name}
                          </h4>
                          <p className="text-[10px] text-slate-400 font-bold">{staff.role === 'Asistan' ? 'Ekip Personeli' : staff.role}</p>
                          <div className="flex items-center gap-3 mt-2 text-[9px] font-black text-slate-400 uppercase tracking-wider">
                            <span>Görevler: {staff.completed}/{staff.totalTasks}</span>
                            <span>•</span>
                            <span>Arıza: {staff.issuesReported}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-[8px] font-black text-slate-400 block uppercase tracking-widest">GÜNLÜK SKOR</span>
                        <span className="text-2xl font-black text-primary block mt-0.5">{staff.score}</span>
                        <span className={`inline-block px-2 py-0.5 rounded text-[8px] font-black uppercase mt-1 ${
                          staff.successRate >= 85 ? 'bg-green-100 text-green-700 dark:bg-green-950/20 dark:text-green-400' :
                          staff.successRate >= 50 ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/20 dark:text-blue-400' :
                          'bg-red-100 text-red-700 dark:bg-red-950/20 dark:text-red-400'
                        }`}>
                          %{staff.successRate} Başarı
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

      </div>

      {/* STAFF DETAIL MODAL */}
      {selectedStaff && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-6 border-b border-[var(--border)] flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-black text-sm">
                  {selectedStaff.full_name?.substring(0, 2).toUpperCase() || 'PE'}
                </div>
                <div>
                  <h3 className="font-extrabold text-lg text-slate-800 dark:text-white">{selectedStaff.full_name}</h3>
                  <p className="text-xs text-slate-400 font-bold">{selectedStaff.role === 'Asistan' ? 'Ekip Personeli' : selectedStaff.role}</p>
                </div>
              </div>
              <button 
                onClick={() => setSelectedStaff(null)} 
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full font-black text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 transition-all cursor-pointer"
              >
                Kapat
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              
              {/* Daily KPI Scorecard */}
              <div className="bg-slate-50 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-800/80 p-5 rounded-2xl grid grid-cols-3 gap-4 text-center">
                <div>
                  <span className="text-[8px] font-black text-slate-400 block uppercase tracking-widest">GÖREV BAŞARISI</span>
                  <span className="text-xl font-black text-slate-800 dark:text-white block mt-1">{selectedStaff.completed} / {selectedStaff.totalTasks}</span>
                  <span className="text-[9px] text-slate-400 font-bold block mt-1">Geciken: {selectedStaff.delayed}</span>
                </div>
                <div>
                  <span className="text-[8px] font-black text-slate-400 block uppercase tracking-widest">KPI BAŞARI ORANI</span>
                  <span className="text-xl font-black text-primary block mt-1">%{selectedStaff.successRate}</span>
                  <span className="text-[9px] text-slate-400 font-bold block mt-1">
                    {selectedStaff.successRate >= 80 ? 'Mükemmel' : selectedStaff.successRate >= 50 ? 'Başarılı' : 'Geliştirilmeli'}
                  </span>
                </div>
                <div>
                  <span className="text-[8px] font-black text-slate-400 block uppercase tracking-widest">BİLDİRİLEN ARIZA</span>
                  <span className="text-xl font-black text-slate-800 dark:text-white block mt-1">{selectedStaff.issuesReported}</span>
                  <span className="text-[9px] text-slate-400 font-bold block mt-1">Sahadaki Katkı</span>
                </div>
              </div>

              {/* Score Breakdown Alert */}
              <div className="bg-primary/5 border border-primary/10 p-4 rounded-xl flex items-center justify-between text-xs">
                <div className="flex items-center gap-3 font-semibold text-slate-700 dark:text-slate-300">
                  <Award className="w-5 h-5 text-primary" />
                  <span>Günlük Performans Puanı</span>
                </div>
                <span className="text-lg font-black text-primary">{selectedStaff.score} Puan</span>
              </div>

              {/* Tasks List */}
              <div className="space-y-3">
                <h4 className="font-extrabold text-sm text-slate-800 dark:text-white flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-primary" /> Atanan Görevler ({selectedStaff.totalTasks})
                </h4>
                {selectedStaff.totalTasks === 0 ? (
                  <p className="text-xs text-slate-400 italic text-center py-4 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                    Bu günde bu personele atanmış görev bulunmamaktadır.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedStaff.tasksList.map((task: any) => (
                      <div 
                        key={task.id}
                        className="p-3.5 bg-slate-50/50 dark:bg-slate-900/10 border border-slate-100 dark:border-slate-800 rounded-xl flex items-center justify-between"
                      >
                        <div>
                          <h5 className="font-extrabold text-xs text-slate-800 dark:text-white">{task.title}</h5>
                          {task.target_time && (
                            <p className="text-[10px] text-slate-400 font-bold mt-1 flex items-center gap-1">
                              <Clock className="w-3 h-3" /> Hedef Saat: {task.target_time.substring(0, 5)}
                            </p>
                          )}
                        </div>
                        <span className={`px-2 py-0.5 text-[8px] font-black uppercase rounded ${
                          task.status === 'Done' ? 'bg-green-100 text-green-700 dark:bg-green-950/20 dark:text-green-400' :
                          task.status === 'Incomplete' ? 'bg-orange-100 text-orange-700 dark:bg-orange-950/20 dark:text-orange-400' :
                          task.status === 'Delayed' ? 'bg-red-100 text-red-700 dark:bg-red-950/20 dark:text-red-400 animate-pulse' :
                          task.status === 'InProgress' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400' :
                          'bg-slate-100 text-slate-500 dark:bg-slate-800'
                        }`}>
                          {task.status === 'Done' ? 'TAMAMLANDI' : 
                           task.status === 'Incomplete' ? 'EKSİK' : 
                           task.status === 'Delayed' ? 'GECİKTİ' : 
                           task.status === 'InProgress' ? 'SAHADA' : 'YAPILACAK'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Reported Issues in Modal */}
              <div className="space-y-3">
                <h4 className="font-extrabold text-sm text-slate-800 dark:text-white flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-primary" /> Bildirilen Arıza & Bakımlar ({selectedStaff.issuesReported})
                </h4>
                {selectedStaff.issuesReported === 0 ? (
                  <p className="text-xs text-slate-400 italic text-center py-4 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                    Bu günde personel tarafından bildirilen arıza veya sorun bulunmamaktadır.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {issues
                      .filter(i => i.reported_by === selectedStaff.id)
                      .map((issue: any) => (
                        <div 
                          key={issue.id}
                          className="p-3 bg-red-50/50 dark:bg-red-950/5 border border-red-100/50 dark:border-red-900/20 rounded-xl"
                        >
                          <div className="flex items-center justify-between">
                            <h5 className="font-extrabold text-xs text-red-800 dark:text-red-400">{issue.title}</h5>
                            <span className="text-[8px] font-black bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 px-2 py-0.5 rounded uppercase">
                              {issue.priority}
                            </span>
                          </div>
                          {issue.description && (
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 italic">"{issue.description}"</p>
                          )}
                        </div>
                      ))}
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>
      )}

      {/* EVENT ADD/EDIT MODAL */}
      {isEventModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl w-full max-w-xl flex flex-col overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-[var(--border)] flex items-center justify-between">
              <h3 className="font-extrabold text-lg text-slate-800 dark:text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-emerald-500" /> {editingEventId ? 'Etkinliği Düzenle' : 'Yeni Etkinlik Planla'}
              </h3>
              <button 
                type="button"
                onClick={() => setIsEventModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="p-6 space-y-4">
              {!editingEventId && (
                <>
                  <div className="space-y-1">
                    <label className="text-xs font-black uppercase text-slate-400 block">Ekleme Yöntemi</label>
                    <div className="flex gap-4 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                      <button
                        type="button"
                        onClick={() => {
                          setCreationType('manuel');
                          setEventFormData({ title: '', time: '20:00', type: 'Etkinlik', area_id: 'genel-alan', notes: '' });
                          setSelectedTemplateId('');
                        }}
                        className={`flex-1 py-2 text-xs font-black uppercase rounded-lg transition-all ${creationType === 'manuel' ? 'bg-primary text-white shadow-md' : 'text-slate-500'}`}
                      >
                        Manuel Giriş
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCreationType('standard');
                          setEventFormData({ title: '', time: '', type: '', area_id: 'genel-alan', notes: '' });
                          setSelectedTemplateId('');
                        }}
                        className={`flex-1 py-2 text-xs font-black uppercase rounded-lg transition-all ${creationType === 'standard' ? 'bg-primary text-white shadow-md' : 'text-slate-500'}`}
                      >
                        Standart Şablon
                      </button>
                    </div>
                  </div>

                  {creationType === 'standard' && (
                    <div className="space-y-1">
                      <label className="text-xs font-black uppercase text-slate-400 block">Standart Şablon Seçin</label>
                      <select 
                        required 
                        className="h-12 w-full rounded-xl bg-[var(--background)] border border-[var(--border)] px-3 text-sm focus:ring-2 focus:ring-primary/20 outline-none font-bold" 
                        value={selectedTemplateId} 
                        onChange={e => {
                          const tid = e.target.value;
                          setSelectedTemplateId(tid);
                          const template = standardTemplates.find(t => t.id === tid);
                          if (template) {
                            setEventFormData({
                              title: template.title,
                              time: template.time || '20:00',
                              type: template.type || 'Etkinlik',
                              area_id: template.area_id || 'genel-alan',
                              notes: template.notes || ''
                            });
                          }
                        }}
                      >
                        <option value="">Şablon Seçin...</option>
                        {standardTemplates.map(t => {
                          const areaName = areas.find(a => a.id === t.area_id)?.name || 'Genel Alan';
                          return (
                            <option key={t.id} value={t.id}>
                              {t.title} ({areaName} • {t.time?.substring(0,5)})
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  )}
                </>
              )}

              <div className="space-y-1">
                <label className="text-xs font-black uppercase text-slate-400 block">Etkinlik Başlığı</label>
                <Input required value={eventFormData.title} onChange={e => setEventFormData({...eventFormData, title: e.target.value})} placeholder="Etkinlik adını yazın..." />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-slate-400 block">Mekan</label>
                  <select required className="h-12 w-full rounded-xl bg-[var(--background)] border border-[var(--border)] px-3 text-sm focus:ring-2 focus:ring-primary/20 outline-none" value={eventFormData.area_id} onChange={e => setEventFormData({...eventFormData, area_id: e.target.value})}>
                    <option value="">Mekan Seçin</option>
                    <option value="genel-alan">Genel Alan</option>
                    {areas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-slate-400 block">Etkinlik Türü</label>
                  <Input required value={eventFormData.type} onChange={e => setEventFormData({...eventFormData, type: e.target.value})} placeholder="Örn: Konser, Şov" />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black uppercase text-slate-400 block">Başlangıç Saati</label>
                <Input required type="time" value={eventFormData.time} onChange={e => setEventFormData({...eventFormData, time: e.target.value})} />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black uppercase text-slate-400 block">Yönetici / Operasyon Notları</label>
                <textarea 
                  className="w-full min-h-[100px] rounded-xl bg-[var(--background)] border border-[var(--border)] p-3 text-sm font-medium focus:ring-2 focus:ring-primary/20 outline-none" 
                  value={eventFormData.notes} 
                  onChange={e => setEventFormData({...eventFormData, notes: e.target.value})}
                  placeholder="Ek teknik notlar veya detaylar..."
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border)]">
                <Button type="button" variant="ghost" className="rounded-xl px-5" onClick={() => setIsEventModalOpen(false)}>İptal</Button>
                <Button type="submit" className="rounded-xl px-6 bg-primary hover:bg-primary/95 text-white">Kaydet</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SHIFT ADD/EDIT MODAL */}
      {isShiftModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl w-full max-w-xl flex flex-col overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-[var(--border)] flex items-center justify-between">
              <h3 className="font-extrabold text-lg text-slate-800 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-500" /> {editingShiftId ? 'Vardiyayı Düzenle' : 'Yeni Vardiya Tanımla'}
              </h3>
              <button 
                type="button"
                onClick={() => setIsShiftModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveShift} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-black uppercase text-slate-400 block">Vardiya Adı / Tipi</label>
                <select
                  className="h-12 w-full rounded-xl bg-[var(--background)] border border-[var(--border)] px-3 text-sm focus:ring-2 focus:ring-primary/20 outline-none font-bold"
                  value={(() => {
                    const code = Object.keys(SHIFT_CODES).find(k => {
                      const times = SHIFT_CODES[k];
                      return shiftFormData.name === times.label && 
                             (times.start === '00:00' || (shiftFormData.startTime === times.start && shiftFormData.endTime === times.end));
                    });
                    return code || 'CUSTOM';
                  })()}
                  onChange={(e) => {
                    const code = e.target.value;
                    if (code === 'CUSTOM') {
                      setShiftFormData({
                        ...shiftFormData,
                        name: ''
                      });
                    } else {
                      const times = SHIFT_CODES[code];
                      setShiftFormData({
                        ...shiftFormData,
                        name: times.label,
                        startTime: times.start,
                        endTime: times.end
                      });
                    }
                  }}
                >
                  <option value="CUSTOM">Manuel / Özel Giriş</option>
                  {Object.keys(SHIFT_CODES).map(code => {
                    const times = SHIFT_CODES[code];
                    return (
                      <option key={code} value={code}>
                        {times.label} {times.start !== '00:00' ? `(${times.start} - ${times.end})` : '(İzin/OFF)'}
                      </option>
                    );
                  })}
                </select>
                <div className="mt-3">
                  <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">Vardiya Adı Özelleştir</label>
                  <Input required value={shiftFormData.name} onChange={e => setShiftFormData({...shiftFormData, name: e.target.value})} placeholder="Vardiya adını yazın..." />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-slate-400 block">Başlangıç Saati</label>
                  <Input type="time" value={shiftFormData.startTime} onChange={e => setShiftFormData({...shiftFormData, startTime: e.target.value})} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-slate-400 block">Bitiş Saati</label>
                  <Input type="time" value={shiftFormData.endTime} onChange={e => setShiftFormData({...shiftFormData, endTime: e.target.value})} />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black uppercase text-slate-400 block mb-1">Çalışan Personeller</label>
                <div className="max-h-[160px] overflow-y-auto border border-[var(--border)] rounded-xl p-3 bg-[var(--background)] grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {profiles
                    .filter(p => (p.role === 'Ekip Personeli' || p.role === 'Asistan' || (p.role?.includes('Müdür') && p.role !== 'Etkinlik Müdürü') || p.role?.includes('Şef')) && p.role !== 'Etkinlik Koordinatörü')
                    .map(staff => {
                      const isChecked = shiftFormData.assignees.includes(staff.id);
                      return (
                        <label 
                          key={staff.id} 
                          className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors ${
                            isChecked 
                              ? 'bg-blue-50/50 border-blue-200 dark:bg-blue-950/20 dark:border-blue-900/30' 
                              : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <input 
                            type="checkbox"
                            className="rounded border-slate-300 text-primary focus:ring-primary h-4 w-4"
                            checked={isChecked}
                            onChange={() => {
                              const nextAssignees = isChecked 
                                ? shiftFormData.assignees.filter(id => id !== staff.id) 
                                : [...shiftFormData.assignees, staff.id];
                              setShiftFormData({...shiftFormData, assignees: nextAssignees});
                            }}
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{staff.full_name}</p>
                            <p className="text-[9px] text-slate-400 font-bold truncate">{staff.role}</p>
                          </div>
                        </label>
                      );
                    })}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border)]">
                <Button type="button" variant="ghost" className="rounded-xl px-5" onClick={() => setIsShiftModalOpen(false)}>İptal</Button>
                <Button type="submit" className="rounded-xl px-6 bg-primary hover:bg-primary/95 text-white">Kaydet</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TASK ASSIGN MODAL */}
      {isTaskModalOpen && taskAssignStaff && taskAssignShift && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-[var(--border)] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-black text-xs shrink-0">
                  {taskAssignStaff.full_name?.substring(0, 2).toUpperCase() || 'PE'}
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-800 dark:text-white">
                    {taskAssignStaff.full_name} için Görev Planla
                  </h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    Tarih: {new Date(selectedDate).toLocaleDateString('tr-TR')} • Vardiya: {taskAssignShift.name}
                  </p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setIsTaskModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Task Creation Form */}
              <form onSubmit={handleCreateTask} className="space-y-4 border-r border-[var(--border)] pr-0 md:pr-6">
                <h4 className="font-extrabold text-xs text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                  {editingTaskId ? <Edit className="w-4 h-4 text-primary" /> : <Plus className="w-4 h-4 text-primary" />}
                  {editingTaskId ? 'Görevi Düzenle' : 'Yeni Görev Ekle'}
                </h4>
                
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-slate-400 block">Görev Başlığı</label>
                  <Input required value={taskTitle} onChange={e => setTaskTitle(e.target.value)} placeholder="Örn: Sahne kablo düzeni kontrolü" />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-slate-400 block">Açıklama / Detay</label>
                  <textarea 
                    className="w-full min-h-[80px] rounded-xl bg-[var(--background)] border border-[var(--border)] p-3 text-xs font-medium focus:ring-2 focus:ring-primary/20 outline-none" 
                    value={taskDescription} 
                    onChange={e => setTaskDescription(e.target.value)}
                    placeholder="Görevle ilgili teknik detaylar..."
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-slate-400 block">Hedef / Bitiş Saati</label>
                  <Input type="time" value={taskTargetTime} onChange={e => setTaskTargetTime(e.target.value)} />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-slate-400 block">Mekan / Alan</label>
                  <select 
                    className="h-12 w-full rounded-xl bg-[var(--background)] border border-[var(--border)] px-3 text-xs focus:ring-2 focus:ring-primary/20 outline-none font-bold" 
                    value={taskAreaId} 
                    onChange={e => setTaskAreaId(e.target.value)}
                  >
                    <option value="">Mekan Seçilmedi</option>
                    {areas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </div>

                <Button type="submit" className="w-full rounded-xl bg-primary hover:bg-primary/95 text-white font-extrabold text-xs uppercase tracking-widest py-3">
                  {editingTaskId ? 'Görevi Güncelle' : 'Görevi Ata'}
                </Button>
                {editingTaskId && (
                  <Button 
                    type="button" 
                    variant="ghost" 
                    onClick={() => {
                      setTaskTitle('');
                      setTaskDescription('');
                      setTaskTargetTime('');
                      setTaskAreaId('genel-alan');
                      setEditingTaskId(null);
                    }} 
                    className="w-full rounded-xl mt-2 font-bold text-xs uppercase"
                  >
                    Düzenlemeyi İptal Et
                  </Button>
                )}
              </form>

              {/* Tasks List */}
              <div className="space-y-4">
                <h4 className="font-extrabold text-xs text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-primary" /> Atanan Görevler ({tasks.filter(t => t.assignee_id === taskAssignStaff.id).length})
                </h4>
                <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                  {tasks.filter(t => t.assignee_id === taskAssignStaff.id).length === 0 ? (
                    <p className="text-xs text-slate-400 italic text-center py-8 bg-slate-50 dark:bg-slate-900/30 rounded-xl border border-dashed border-[var(--border)]">
                      Atanmış görev bulunmuyor.
                    </p>
                  ) : (
                    tasks
                      .filter(t => t.assignee_id === taskAssignStaff.id)
                      .map((task: any) => (
                        <div 
                          key={task.id}
                          className="p-3 bg-slate-50 dark:bg-slate-900/30 border border-[var(--border)] rounded-xl flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <h5 className="font-bold text-xs text-slate-800 dark:text-slate-200 truncate">{task.title}</h5>
                            <div className="flex items-center gap-3 mt-1 text-[9px] text-slate-400 font-bold">
                              {task.target_time && (
                                <span className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" /> {task.target_time.substring(0, 5)}
                                </span>
                              )}
                              <span className="uppercase text-primary">{task.status}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setTaskTitle(task.title);
                                setTaskDescription(task.description || '');
                                setTaskTargetTime(task.target_time ? task.target_time.substring(0, 5) : '');
                                setTaskAreaId(task.area_id || 'genel-alan');
                                setEditingTaskId(task.id);
                              }}
                              className="p-1 hover:bg-primary/10 hover:text-primary rounded-lg text-slate-400 transition-colors"
                              title="Görevi Düzenle"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task.id)}
                              className="p-1 hover:bg-red-50 dark:hover:bg-red-950/20 hover:text-red-600 rounded-lg text-slate-400 transition-colors"
                              title="Görevi Sil"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>
            
            <div className="p-6 border-t border-[var(--border)] bg-slate-50 dark:bg-slate-900/50 flex justify-end">
              <Button type="button" className="px-6 rounded-xl" onClick={() => setIsTaskModalOpen(false)}>Tamam</Button>
            </div>
          </div>
        </div>
      )}

     </div>
   );
 }
