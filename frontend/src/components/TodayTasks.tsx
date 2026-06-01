import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Phone, AlertCircle, Calendar, CheckCircle, ChevronRight, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { fetchWithAuth } from '../lib/api';
import { useNavigate } from 'react-router-dom';
import LeadProfileModal from './LeadProfileModal';

interface Task {
  id: string;
  type: 'FOLLOW_UP' | 'MISSED' | 'DEMO';
  title: string;
  subtitle: string;
  time: string;
  priority: 'HIGH' | 'CRITICAL' | 'MEDIUM';
  relatedId: string;
}

const TodayTasks: React.FC = () => {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);

  const loadTasks = useCallback(async () => {
    try {
      const response = await fetchWithAuth('/tasks/today');
      // Standardize backend data to component interface
      const mappedTasks = (response || []).map((t: any) => ({
        id: t.id,
        title: t.title,
        subtitle: t.description || (t.leads?.student_name ? `Lead: ${t.leads.student_name}` : 'No details'),
        time: t.due_date,
        type: 'FOLLOW_UP', // Default for now
        priority: t.status === 'High' ? 'CRITICAL' : 'HIGH',
        relatedId: t.lead_id
      }));

      setTasks(mappedTasks);
      setErrorNull();
    } catch (err) {
      console.error('Failed to load today tasks:', err);
    }
  }, []);

  const setErrorNull = () => {};

  useEffect(() => {
    let isMounted = true;
    const initialLoad = async () => {
      setLoading(true);
      await loadTasks();
      if (isMounted) setLoading(false);
    };
    initialLoad();
    return () => { isMounted = false; };
  }, [loadTasks]);

  const getPriorityStyles = useCallback((priority: Task['priority']) => {
    switch (priority) {
      case 'CRITICAL': return 'bg-rose-500 text-white';
      case 'HIGH': return 'bg-orange-500 text-white';
      default: return 'bg-blue-500 text-white';
    }
  }, []);

  const getIcon = useCallback((type: Task['type']) => {
    switch (type) {
      case 'FOLLOW_UP': return <Phone size={18} />;
      case 'MISSED': return <AlertCircle size={18} />;
      case 'DEMO': return <Calendar size={18} />;
    }
  }, []);

  const handleCompleteTask = async (e: React.MouseEvent, taskId: string) => {
    e.stopPropagation(); // prevent modal opening
    try {
      await fetchWithAuth(`/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_completed: true })
      });
      // Remove from list
      setTasks(prev => prev.filter(t => t.id !== taskId));
    } catch (err) {
      console.error('Failed to complete task:', err);
    }
  };

  // Memoize rendered task items to avoid re-renders
  const renderedTasks = useMemo(() => tasks.map((task) => (
    <div 
      key={task.id} 
      onClick={() => task.relatedId && setSelectedLeadId(task.relatedId)}
      className="p-5 hover:bg-slate-50 transition-all group cursor-pointer flex items-center"
    >
      <div className={`p-3 rounded-2xl mr-4 flex-shrink-0 shadow-lg shadow-inner ${getPriorityStyles(task.priority)}`}>
        {getIcon(task.type)}
      </div>
      
      <div className="flex-1 min-w-0">
         <div className="flex items-center gap-2 mb-0.5">
            <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors uppercase tracking-tight truncate">
              {task.title}
            </h4>
            <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-md uppercase tracking-tighter ${getPriorityStyles(task.priority)}`}>
               {task.priority}
            </span>
         </div>
         <p className="text-xs font-medium text-slate-500 truncate">{task.subtitle}</p>
         
         <div className="flex items-center mt-2 text-[10px] font-bold text-slate-400">
            <Clock size={12} className="mr-1" />
            {format(new Date(task.time), 'hh:mm a')} • {format(new Date(task.time), 'MMM d')}
         </div>
      </div>

      <button 
        onClick={(e) => handleCompleteTask(e, task.id)}
        className="ml-4 p-2 bg-slate-100 rounded-xl text-slate-400 group-hover:bg-blue-600 group-hover:text-white transition-all shadow-sm"
      >
         <CheckCircle size={20} />
      </button>
    </div>
  )), [tasks, getIcon, getPriorityStyles]);

  if (loading) {
     return (
       <div className="animate-pulse space-y-4">
         {[1,2,3].map(i => <div key={i} className="h-24 bg-slate-100 rounded-[2rem] w-full"></div>)}
       </div>
     );
  }

  return (
    <>
      <div className="bg-white rounded-[2.5rem] border border-slate-50 shadow-sm overflow-hidden">
        <div className="p-8 border-b border-slate-50 flex justify-between items-center bg-slate-50/20">
          <div>
            <h3 className="text-xl font-semibold text-slate-900 tracking-tight italic uppercase">Daily Tasks</h3>
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-[0.2em] mt-1">Pending Priority Matrix</p>
          </div>
          <span className="px-3 py-1 bg-blue-600 text-white text-[10px] font-bold rounded-lg uppercase tracking-widest shadow-lg shadow-blue-500/20">
             {tasks.length}
          </span>
        </div>

        <div className="divide-y divide-slate-50">
          {renderedTasks}
        </div>

        {tasks.length === 0 && (
          <div className="p-12 text-center">
             <div className="bg-emerald-50 text-emerald-500 w-16 h-16 rounded-[1.5rem] flex items-center justify-center mx-auto mb-4 border-2 border-emerald-100/50">
                <CheckCircle size={32} />
             </div>
             <h4 className="text-lg font-bold text-slate-900 uppercase">Clear</h4>
             <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">No pending actions</p>
          </div>
        )}

        <button onClick={() => navigate('/leads')} className="w-full p-6 bg-slate-50/50 text-slate-400 text-[10px] font-bold uppercase tracking-[0.3em] hover:bg-slate-50 hover:text-blue-600 transition-all flex items-center justify-center border-t border-slate-50">
           View Full Queue <ChevronRight size={14} className="ml-2" />
        </button>
      </div>

      {selectedLeadId && (
        <LeadProfileModal 
          isOpen={!!selectedLeadId} 
          onClose={() => setSelectedLeadId(null)} 
          leadId={selectedLeadId} 
        />
      )}
    </>
  );
};

export default TodayTasks;
