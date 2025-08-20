import React, { useState, useMemo, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';
import * as XLSX from 'xlsx';
import { User, Report, UserRole } from '../types.ts';
import { api } from '../services/api.ts';
import { UsersIcon, ChartBarIcon, CheckCircleIcon, FileDownloadIcon, SpinnerIcon, AlertTriangleIcon, RefreshIcon, TrashIcon } from './icons.tsx';
import ReportDetailModal from './ReportDetailModal.tsx';
import { useToast } from '../contexts/ToastContext.tsx';

const ITEMS_PER_PAGE = 10;
const getInitialDateRange = () => ({
    start: new Date(new Date().setMonth(new Date().getMonth() - 1)).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0]
});


// --- SUB-COMPONENTS for better structure ---

const StatCard: React.FC<{ title: string; value: string | number; icon: React.ReactNode; onClick?: () => void; }> = ({ title, value, icon, onClick }) => (
  <div className={`bg-white p-6 rounded-xl shadow-md flex items-center space-x-4 ${onClick ? 'cursor-pointer hover:shadow-lg hover:scale-105 transition-transform duration-200' : ''}`} onClick={onClick}>
    <div className="bg-blue-100 p-3 rounded-full">
      {icon}
    </div>
    <div>
      <p className="text-sm text-gray-500">{title}</p>
      <p className="text-2xl font-bold text-gray-800">{value}</p>
    </div>
  </div>
);

const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
        return (
            <div className="p-2 bg-white border rounded shadow-lg text-sm">
                <p className="font-bold">{label}</p>
                {payload.map((pld: any, index: number) => (
                    <p key={index} style={{ color: pld.color }}>{`${pld.name}: ${pld.value}`}</p>
                ))}
            </div>
        );
    }
    return null;
};

const Pagination: React.FC<{ currentPage: number, totalItems: number, onPageChange: (page: number) => void }> = ({ currentPage, totalItems, onPageChange }) => {
    const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE);
    if (totalPages <= 1) return null;

    return (
        <div className="flex justify-between items-center mt-4 text-sm">
            <button onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1} className="px-3 py-1 bg-gray-200 rounded disabled:opacity-50 hover:bg-gray-300">Précédent</button>
            <span>Page {currentPage} sur {totalPages}</span>
            <button onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages} className="px-3 py-1 bg-gray-200 rounded disabled:opacity-50 hover:bg-gray-300">Suivant</button>
        </div>
    );
};

const EmptyState: React.FC<{ onReset: () => void }> = ({ onReset }) => (
    <div className="text-center bg-white p-12 rounded-xl shadow-md">
        <ChartBarIcon className="mx-auto h-16 w-16 text-gray-300" />
        <h3 className="mt-4 text-xl font-semibold text-gray-800">Aucune donnée à afficher</h3>
        <p className="mt-2 text-sm text-gray-500">
            Il n'y a aucun rapport pour la période ou le filtre sélectionné.
        </p>
        <div className="mt-6">
            <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
                <RefreshIcon className="-ml-1 mr-2 h-5 w-5" />
                Réinitialiser les filtres
            </button>
        </div>
    </div>
);

// --- MAIN DASHBOARD COMPONENT ---

const Dashboard: React.FC<{ user: User }> = ({ user }) => {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const { showToast } = useToast();
  
  const location = useLocation();
  const navigate = useNavigate();
  const queryParams = new URLSearchParams(location.search);
  const urlRegionFilter = queryParams.get('region');

  const [regionFilter, setRegionFilter] = useState<string | null>(urlRegionFilter);
  const [reportsSearch, setReportsSearch] = useState('');
  const [newMembersSearch, setNewMembersSearch] = useState('');
  const [reportsPage, setReportsPage] = useState(1);
  const [newMembersPage, setNewMembersPage] = useState(1);

  // Calculate initial date range only once to ensure consistency
  const initialDateRange = useMemo(() => getInitialDateRange(), []);
  
  const [dateRange, setDateRange] = useState(initialDateRange);
  
  useEffect(() => {
    setRegionFilter(urlRegionFilter);
  }, [urlRegionFilter]);
  
  useEffect(() => {
    const fetchReports = async () => {
      try {
        setLoading(true);
        setError(null);
        const fetchedReports = await api.getReports(user, dateRange);
        setReports(fetchedReports);
      } catch (err: any) {
        setError(`Erreur lors de la récupération des rapports. ${err.code === 'failed-precondition' ? 'Un index Firestore est probablement requis. Veuillez vérifier la console Firebase pour créer l\'index manquant.' : err.message}`);
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchReports();
  }, [user, dateRange]);

  const handleDeleteReport = async (reportId: string) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer ce rapport ? Cette action est irréversible.')) {
        try {
            await api.deleteReport(reportId);
            setReports(prevReports => prevReports.filter(report => report.id !== reportId));
            showToast('Rapport supprimé avec succès.', 'success');
            if (selectedReport?.id === reportId) {
                setSelectedReport(null);
            }
        } catch (error: any) {
            showToast(`Erreur lors de la suppression du rapport: ${error.message}`, 'error');
            console.error(error);
        }
    }
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      setDateRange(prev => ({...prev, [e.target.name]: e.target.value }));
  };

  const handleRegionClick = (data: any) => {
    if (data && data.activePayload && data.activePayload[0]) {
        const region = data.activePayload[0].payload.name;
        navigate(`/admin?region=${encodeURIComponent(region)}`);
    }
  };

  const clearRegionFilter = () => {
    navigate('/admin', { replace: true });
  };
  
  const handleResetFilters = () => {
    setDateRange(initialDateRange);
    setReportsSearch('');
    setNewMembersSearch('');
    setReportsPage(1);
    setNewMembersPage(1);
    setRegionFilter(null);
    navigate('/admin', { replace: true });
  };

  const isFilterActive = useMemo(() => {
    const isDateChanged = dateRange.start !== initialDateRange.start || dateRange.end !== initialDateRange.end;
    const isSearchActive = reportsSearch !== '' || newMembersSearch !== '';
    const isRegionFiltered = !!regionFilter;
    return isDateChanged || isSearchActive || isRegionFiltered;
  }, [dateRange, reportsSearch, newMembersSearch, regionFilter, initialDateRange]);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // --- DERIVED DATA & FILTERS ---
  const stats = useMemo(() => {
    const reportsToAnalyze = regionFilter ? reports.filter(r => r.region === regionFilter) : reports;
    if (reportsToAnalyze.length === 0) return { totalReports: 0, avgAttendance: 0, totalMembers: 0, newMembers: 0 };
    
    const totalReports = reportsToAnalyze.length;
    const totalAttendees = reportsToAnalyze.reduce((acc, r) => acc + r.attendees, 0);
    const avgAttendance = totalReports > 0 ? Math.round(totalAttendees / totalReports) : 0;
    const newMembers = reportsToAnalyze.reduce((acc, r) => acc + r.invitedPeople.length, 0);
    
    const latestReportsByLeader = new Map<string, Report>();
    reportsToAnalyze.forEach(r => {
        const key = `${r.region}-${r.leaderName}`;
        if (!latestReportsByLeader.has(key) || new Date(r.cellDate) > new Date(latestReportsByLeader.get(key)!.cellDate)) {
            latestReportsByLeader.set(key, r);
        }
    });

    const totalMembers = Array.from(latestReportsByLeader.values()).reduce((acc, r) => acc + r.registeredMembers, 0);

    return { totalReports, avgAttendance, totalMembers, newMembers };
  }, [reports, regionFilter]);
  
  const attendanceOverTimeData = useMemo(() => {
    const reportsToAnalyze = (regionFilter ? reports.filter(r => r.region === regionFilter) : reports)
                                .sort((a,b) => new Date(a.cellDate).getTime() - new Date(b.cellDate).getTime());

    const groupedByDate: { [date: string]: { reports: number; totalPresent: number; newInvited: number } } = {};
    
    reportsToAnalyze.forEach(r => {
        const date = new Date(r.cellDate).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit'});
        if (!groupedByDate[date]) {
            groupedByDate[date] = { reports: 0, totalPresent: 0, newInvited: 0 };
        }
        groupedByDate[date].reports += 1;
        groupedByDate[date].totalPresent += r.totalPresent;
        groupedByDate[date].newInvited += r.invitedPeople.length;
    });

    return Object.entries(groupedByDate).map(([date, values]) => ({
        date,
        "Rapports soumis": values.reports,
        "Présence totale": values.totalPresent,
        "Nouveaux invités": values.newInvited,
    }));
  }, [reports, regionFilter]);

  const inactiveCells = useMemo(() => {
    const twoWeeksAgo = new Date(dateRange.end);
    twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

    const latestReportByCell = new Map<string, string>();
    reports.forEach(r => {
        const cellId = `${r.leaderName} (${r.region})`;
        const currentLatest = latestReportByCell.get(cellId);
        if (!currentLatest || new Date(r.cellDate) > new Date(currentLatest)) {
            latestReportByCell.set(cellId, r.cellDate);
        }
    });

    const inactive = [];
    for (const [cellId, latestDate] of latestReportByCell.entries()) {
        if (new Date(latestDate) < twoWeeksAgo) {
            inactive.push({ cellId, latestDate });
        }
    }
    return inactive.sort((a,b) => new Date(a.latestDate).getTime() - new Date(b.latestDate).getTime());
  }, [reports, dateRange.end]);

  const filteredReports = useMemo(() => {
    return reports
      .filter(r => !regionFilter || r.region === regionFilter)
      .filter(r => !reportsSearch || r.leaderName.toLowerCase().includes(reportsSearch.toLowerCase()) || r.region.toLowerCase().includes(reportsSearch.toLowerCase()));
  }, [reports, regionFilter, reportsSearch]);

  const paginatedReports = useMemo(() => {
    return filteredReports.slice((reportsPage - 1) * ITEMS_PER_PAGE, reportsPage * ITEMS_PER_PAGE);
  }, [filteredReports, reportsPage]);

  const newMembersData = useMemo(() => {
    const allNewMembers = reports.flatMap(report => 
      report.invitedPeople.map(person => ({ ...person, region: report.region, cellDate: report.cellDate, leaderName: report.leaderName }))
    );
    return allNewMembers.sort((a, b) => new Date(b.cellDate).getTime() - new Date(a.cellDate).getTime());
  }, [reports]);

  const filteredNewMembers = useMemo(() => {
    return newMembersData
        .filter(p => !regionFilter || p.region === regionFilter)
        .filter(p => !newMembersSearch || p.name.toLowerCase().includes(newMembersSearch.toLowerCase()) || p.leaderName.toLowerCase().includes(newMembersSearch.toLowerCase()) || p.region.toLowerCase().includes(newMembersSearch.toLowerCase()));
  }, [newMembersData, regionFilter, newMembersSearch]);
  
  const paginatedNewMembers = useMemo(() => {
    return filteredNewMembers.slice((newMembersPage - 1) * ITEMS_PER_PAGE, newMembersPage * ITEMS_PER_PAGE);
  }, [filteredNewMembers, newMembersPage]);

  const attendanceByRegionData = useMemo(() => {
    if (user.role === UserRole.REGIONAL_PASTOR) return [];
    const regionalData: { [key: string]: { attendees: number, registered: number } } = {};
    reports.forEach(report => {
        if (!regionalData[report.region]) regionalData[report.region] = { attendees: 0, registered: 0 };
        regionalData[report.region].attendees += report.attendees;
        regionalData[report.region].registered += report.registeredMembers;
    });
    return Object.entries(regionalData).map(([name, data]) => ({
      name, 'Taux de présence (%)': data.registered > 0 ? Math.round((data.attendees / data.registered) * 100) : 0,
    })).filter(d => d['Taux de présence (%)'] > 0).sort((a,b) => b['Taux de présence (%)'] - a['Taux de présence (%)']);
  }, [reports, user.role]);

  const handleExport = () => {
    if (reports.length === 0) return;
    const reportsSheetData = filteredReports.map(r => ({ "Date de la cellule": new Date(r.cellDate).toLocaleDateString('fr-FR'), "Région": r.region, "Responsable": r.leaderName, "Contact Responsable": r.leaderContact, "Membres inscrits": r.registeredMembers, "Présents": r.attendees, "Absents": r.absentees, "Total Présents": r.totalPresent, "Nouveaux Invités (nombre)": r.invitedPeople.length, "Programme des visites": r.visitSchedule, "Étude biblique": r.bibleStudy, "Heure de réveil & miracle": r.miracleHour, "Culte dominical": r.sundayServiceAttendance, "Sortie d'évangélisation": r.evangelismOuting, "Message": r.message, "Date de soumission": new Date(r.submittedAt).toLocaleString('fr-FR'), }));
    const newMembersSheetData = filteredNewMembers.map(p => ({ "Nom de l'invité": p.name, "Contact": p.contact, "Adresse": p.address, "Date de la rencontre": new Date(p.cellDate).toLocaleDateString('fr-FR'), "Responsable Cellule": p.leaderName, "Région": p.region, }));
    const visitsSheetData = filteredReports.flatMap(r => r.visitsMade.map(v => ({ "Personne visitée": v.name, "Sujet": v.subject, "Besoin exprimé": v.need, "Date de la cellule": new Date(r.cellDate).toLocaleDateString('fr-FR'), "Responsable Cellule": r.leaderName, "Région": r.region, })) );
    const wsReports = XLSX.utils.json_to_sheet(reportsSheetData);
    const wsNewMembers = XLSX.utils.json_to_sheet(newMembersSheetData);
    const wsVisits = XLSX.utils.json_to_sheet(visitsSheetData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, wsReports, "Rapports");
    if (newMembersSheetData.length > 0) XLSX.utils.book_append_sheet(wb, wsNewMembers, "Nouveaux Invités");
    if (visitsSheetData.length > 0) XLSX.utils.book_append_sheet(wb, wsVisits, "Visites Effectuées");
    const fileName = `Export_Rapports_MVCP_${dateRange.start}_au_${dateRange.end}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  const renderDashboardContent = () => {
    if (!loading && reports.length === 0 && !error) {
        return <EmptyState onReset={handleResetFilters} />;
    }

    return (
        <div className="space-y-8">
             {regionFilter && (
                <div className="bg-blue-50 p-3 rounded-lg flex justify-between items-center text-blue-800 animate-fade-in">
                    <span>Filtre activé pour la région : <strong className="font-semibold">{regionFilter}</strong></span>
                    <button onClick={clearRegionFilter} className="text-sm font-semibold hover:underline">Effacer le filtre</button>
                </div>
            )}
            
            {inactiveCells.length > 0 && user.role === UserRole.NATIONAL_COORDINATOR && (
                <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-r-lg" id="alerts">
                    <div className="flex">
                        <div className="py-1"><AlertTriangleIcon className="h-6 w-6 text-yellow-500 mr-4"/></div>
                        <div>
                            <p className="font-bold text-yellow-800">Alertes d'inactivité</p>
                            <p className="text-sm text-yellow-700">
                                {inactiveCells.length} cellule(s) n'ont pas soumis de rapport depuis plus de 2 semaines : {inactiveCells.map(c => c.cellId).join(', ')}.
                            </p>
                        </div>
                    </div>
                </div>
            )}
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard title="Rapports Soumis" value={stats.totalReports} icon={<ChartBarIcon className="h-8 w-8 text-blue-600"/>} onClick={() => scrollTo('reports-list')} />
                <StatCard title="Membres Inscrits" value={stats.totalMembers} icon={<UsersIcon className="h-8 w-8 text-blue-600"/>} />
                <StatCard title="Présence Moyenne" value={stats.avgAttendance} icon={<CheckCircleIcon className="h-8 w-8 text-blue-600"/>} />
                <StatCard title="Nouveaux Invités" value={stats.newMembers} icon={<UsersIcon className="h-8 w-8 text-blue-600"/>} onClick={() => scrollTo('new-members-list')} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                <div className="lg:col-span-3 bg-white p-6 rounded-xl shadow-md">
                    <h3 className="font-semibold text-gray-700 mb-4">Évolution de la participation</h3>
                    <ResponsiveContainer width="100%" height={300}>
                        <LineChart data={attendanceOverTimeData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="date" />
                            <YAxis />
                            <Tooltip content={<CustomTooltip />} />
                            <Legend />
                            <Line type="monotone" dataKey="Présence totale" stroke="#3B82F6" strokeWidth={2} />
                            <Line type="monotone" dataKey="Nouveaux invités" stroke="#10B981" strokeWidth={2} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
                {user.role === UserRole.NATIONAL_COORDINATOR && (
                    <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-md">
                        <h3 className="font-semibold text-gray-700 mb-4">Taux de présence par région (%)</h3>
                        <ResponsiveContainer width="100%" height={300}>
                            <BarChart layout="vertical" data={attendanceByRegionData} margin={{ top: 5, right: 20, left: 50, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis type="number" />
                                <YAxis dataKey="name" type="category" width={80} tick={{ fontSize: 12 }} />
                                <Tooltip content={<CustomTooltip />} />
                                <Bar dataKey="Taux de présence (%)" fill="#3B82F6" onClick={handleRegionClick} className="cursor-pointer" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                )}
            </div>
            
            <div className="bg-white p-6 rounded-xl shadow-md" id="reports-list">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="font-semibold text-gray-700">Rapports Récents</h3>
                    <input type="text" placeholder="Rechercher..." value={reportsSearch} onChange={e => setReportsSearch(e.target.value)} className="p-2 border rounded-md w-64"/>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-600">
                         <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                            <tr>
                                <th className="px-4 py-3">Date Cellule</th>
                                <th className="px-4 py-3">Responsable</th>
                                {user.role === UserRole.NATIONAL_COORDINATOR && <th className="px-4 py-3">Région</th>}
                                <th className="px-4 py-3 text-center">Présents / Inscrits</th>
                                <th className="px-4 py-3 text-center">Nouveaux</th>
                                <th className="px-4 py-3"></th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedReports.map(r => (
                                <tr key={r.id} className="bg-white border-b hover:bg-gray-50">
                                    <td className="px-4 py-3">{new Date(r.cellDate).toLocaleDateString('fr-FR')}</td>
                                    <td className="px-4 py-3 font-medium text-gray-900">{r.leaderName}</td>
                                    {user.role === UserRole.NATIONAL_COORDINATOR && <td className="px-4 py-3">{r.region}</td>}
                                    <td className="px-4 py-3 text-center">{r.attendees} / {r.registeredMembers}</td>
                                    <td className="px-4 py-3 text-center">{r.invitedPeople.length}</td>
                                    <td className="px-4 py-3 text-right">
                                        <div className="flex items-center justify-end space-x-2">
                                            <button onClick={() => setSelectedReport(r)} className="text-blue-600 hover:underline text-xs font-medium">Détails</button>
                                            <button onClick={() => handleDeleteReport(r.id)} className="text-red-600 hover:text-red-800 p-1 rounded-full hover:bg-red-100 transition-colors" aria-label="Supprimer le rapport">
                                                <TrashIcon className="h-4 w-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <Pagination currentPage={reportsPage} totalItems={filteredReports.length} onPageChange={setReportsPage} />
            </div>

            <div className="bg-white p-6 rounded-xl shadow-md" id="new-members-list">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="font-semibold text-gray-700">Nouveaux Invités</h3>
                    <input type="text" placeholder="Rechercher..." value={newMembersSearch} onChange={e => setNewMembersSearch(e.target.value)} className="p-2 border rounded-md w-64"/>
                </div>
                 <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-600">
                         <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                            <tr>
                                <th className="px-4 py-3">Nom</th>
                                <th className="px-4 py-3">Contact</th>
                                <th className="px-4 py-3">Cellule (Responsable)</th>
                                {user.role === UserRole.NATIONAL_COORDINATOR && <th className="px-4 py-3">Région</th>}
                                <th className="px-4 py-3">Date</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedNewMembers.map(p => (
                                <tr key={p.id} className="bg-white border-b hover:bg-gray-50">
                                    <td className="px-4 py-3 font-medium text-gray-900">{p.name}</td>
                                    <td className="px-4 py-3">{p.contact}</td>
                                    <td className="px-4 py-3">{p.leaderName}</td>
                                    {user.role === UserRole.NATIONAL_COORDINATOR && <td className="px-4 py-3">{p.region}</td>}
                                    <td className="px-4 py-3">{new Date(p.cellDate).toLocaleDateString('fr-FR')}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <Pagination currentPage={newMembersPage} totalItems={filteredNewMembers.length} onPageChange={setNewMembersPage} />
            </div>
        </div>
    );
  };
  
  return (
    <div className="space-y-6">
        <h1 className="text-3xl font-bold text-gray-800">Tableau de bord {user.role === UserRole.REGIONAL_PASTOR ? `- Région ${user.region}`: ''}</h1>
        
        <div className="bg-white p-4 rounded-xl shadow-md flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div>
                <label htmlFor="start" className="text-sm font-medium text-gray-700 mr-2">Du</label>
                <input type="date" name="start" id="start" value={dateRange.start} onChange={handleDateChange} className="p-2 border rounded-md text-sm" />
            </div>
            <div>
                <label htmlFor="end" className="text-sm font-medium text-gray-700 mr-2">Au</label>
                <input type="date" name="end" id="end" value={dateRange.end} onChange={handleDateChange} className="p-2 border rounded-md text-sm" />
            </div>
            {isFilterActive && (
              <button onClick={handleResetFilters} className="flex items-center space-x-2 text-sm text-gray-600 hover:text-gray-900 font-medium p-2 rounded-md hover:bg-gray-100 transition-colors">
                  <RefreshIcon className="h-4 w-4"/>
                  <span>Réinitialiser</span>
              </button>
            )}
          </div>
          <button onClick={handleExport} disabled={reports.length === 0} className="flex items-center space-x-2 bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-lg disabled:bg-green-300 disabled:cursor-not-allowed">
              <FileDownloadIcon className="h-5 w-5"/>
              <span>Exporter (XLSX)</span>
          </button>
        </div>

        {loading ? (
            <div className="flex justify-center p-20"><SpinnerIcon className="h-12 w-12 text-blue-600"/></div>
        ) : error ? (
            <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded-md shadow">
                <h3 className="font-bold">Une erreur est survenue</h3>
                <p>{error}</p>
            </div>
        ) : (
            renderDashboardContent()
        )}

        {selectedReport && <ReportDetailModal report={selectedReport} onClose={() => setSelectedReport(null)} onDelete={handleDeleteReport} />}
    </div>
  );
};

export default Dashboard;