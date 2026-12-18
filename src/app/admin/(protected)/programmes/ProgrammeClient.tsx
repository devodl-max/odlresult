'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Search,
  Filter,
  ArrowUpDown,
  Edit3,
  Trash2,
  Power,
  AlertTriangle,
  ShieldAlert,
  Loader2,
  X,
  CheckCircle2,
} from 'lucide-react';

export interface ProgrammeData {
  id: string;
  code: string;
  name: string;
  department: string;
  duration?: string | null;
  status: string; // ACTIVE, INACTIVE
  _count: {
    students: number;
    courses: number;
    resultBatches: number;
  };
}

export function ProgrammeClient({ initialProgrammes }: { initialProgrammes: ProgrammeData[] }) {
  const router = useRouter();
  const [programmes, setProgrammes] = useState<ProgrammeData[]>(initialProgrammes);

  // Search, Filter, Sort State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [sortBy, setSortBy] = useState<'name' | 'code' | 'department'>('name');

  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form State
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [faculty, setFaculty] = useState('');
  const [duration, setDuration] = useState('2 Years');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete / Deactivate Modal Guard State
  const [targetProgramme, setTargetProgramme] = useState<ProgrammeData | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Refresh data from server
  const refreshProgrammes = async () => {
    try {
      const res = await fetch('/api/admin/programmes');
      const data = await res.json();
      if (data.success && Array.isArray(data.programmes)) {
        setProgrammes(data.programmes);
      }
    } catch (err) {
      console.error('Failed to refresh programmes:', err);
    }
  };

  // Open modal for ADD
  const handleOpenAddModal = () => {
    setEditingId(null);
    setCode('');
    setName('');
    setFaculty('Faculty of Management Studies');
    setDuration('2 Years');
    setStatus('ACTIVE');
    setFormError(null);
    setIsModalOpen(true);
  };

  // Open modal for EDIT / MODIFY
  const handleOpenEditModal = (prog: ProgrammeData) => {
    setEditingId(prog.id);
    setCode(prog.code);
    setName(prog.name);
    setFaculty(prog.department || 'Faculty of Management Studies');
    setDuration(prog.duration || '2 Years');
    setStatus(prog.status as 'ACTIVE' | 'INACTIVE');
    setFormError(null);
    setIsModalOpen(true);
  };

  // Submit Add / Edit Form
  const handleSaveProgramme = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!code.trim() || !name.trim() || !faculty.trim()) {
      setFormError('Please fill in all required fields.');
      return;
    }

    setFormLoading(true);

    try {
      const url = editingId
        ? `/api/admin/programmes/${editingId}`
        : '/api/admin/programmes';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: code.trim(),
          name: name.trim(),
          faculty: faculty.trim(),
          duration: duration.trim(),
          status,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setFormError(data.error || 'Failed to save programme.');
        setFormLoading(false);
        return;
      }

      setIsModalOpen(false);
      await refreshProgrammes();
      router.refresh();
    } catch (err) {
      setFormError('Failed to connect to server.');
    } finally {
      setFormLoading(false);
    }
  };

  // Toggle Active / Inactive Status
  const handleToggleStatus = async (prog: ProgrammeData) => {
    const newStatus = prog.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const res = await fetch(`/api/admin/programmes/${prog.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });

      if (res.ok) {
        await refreshProgrammes();
        router.refresh();
      }
    } catch (err) {
      console.error('Failed to toggle status:', err);
    }
  };

  // Open Delete Guard Modal
  const handleOpenDeleteModal = (prog: ProgrammeData) => {
    setTargetProgramme(prog);
    setIsDeleteModalOpen(true);
  };

  // Delete Programme (Normal or Force)
  const handleDeleteProgramme = async (force: boolean = false) => {
    if (!targetProgramme) return;
    setActionLoading(true);

    try {
      const res = await fetch(`/api/admin/programmes/${targetProgramme.id}${force ? '?force=true' : ''}`, {
        method: 'DELETE',
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        alert(data.message || data.error || 'Cannot delete programme.');
        setActionLoading(false);
        return;
      }

      setIsDeleteModalOpen(false);
      setTargetProgramme(null);
      await refreshProgrammes();
      router.refresh();
    } catch (err) {
      alert('Error performing action.');
    } finally {
      setActionLoading(false);
    }
  };

  // Deactivate Programme from Modal
  const handleDeactivateProgramme = async () => {
    if (!targetProgramme) return;
    setActionLoading(true);

    try {
      const res = await fetch(`/api/admin/programmes/${targetProgramme.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'INACTIVE' }),
      });

      if (res.ok) {
        setIsDeleteModalOpen(false);
        setTargetProgramme(null);
        await refreshProgrammes();
        router.refresh();
      }
    } catch (err) {
      alert('Error deactivating programme.');
    } finally {
      setActionLoading(false);
    }
  };

  // Filtering & Sorting Logic
  const filteredProgrammes = programmes
    .filter((p) => {
      // Status Filter
      if (statusFilter === 'ACTIVE' && p.status !== 'ACTIVE') return false;
      if (statusFilter === 'INACTIVE' && p.status !== 'INACTIVE') return false;

      // Search Query
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        p.code.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.department.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (sortBy === 'code') return a.code.localeCompare(b.code);
      if (sortBy === 'department') return a.department.localeCompare(b.department);
      return a.name.localeCompare(b.name);
    });

  const totalRelated = targetProgramme
    ? targetProgramme._count.students + targetProgramme._count.courses + targetProgramme._count.resultBatches
    : 0;

  return (
    <div className="space-y-6">
      {/* Top Banner Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#C99A2E]">
            ACADEMIC SETUP
          </span>
          <h1 className="text-2xl font-serif font-bold text-[#7B241C] mt-0.5">
            Programme Management
          </h1>
          <p className="text-xs text-slate-500 font-sans mt-0.5">
            Add, modify, deactivate, or delete academic programmes. Active programmes populate the student lookup dropdown.
          </p>
        </div>

        <button
          onClick={handleOpenAddModal}
          className="inline-flex items-center gap-2 bg-[#7B241C] hover:bg-[#641A12] text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition-all cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4 text-[#D4A437]" />
          + Add Programme
        </button>
      </div>

      {/* Filter, Search & Sort Control Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by code, name, faculty..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#7B241C]"
          />
        </div>

        {/* Filter & Sort Controls */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end text-xs">
          {/* Status Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 px-3 py-1.5 rounded-lg">
            <Filter className="w-3.5 h-3.5 text-slate-500" />
            <span className="font-semibold text-slate-600">Filter:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="bg-transparent font-bold text-[#7B241C] focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Statuses ({programmes.length})</option>
              <option value="ACTIVE">
                Active Only ({programmes.filter((p) => p.status === 'ACTIVE').length})
              </option>
              <option value="INACTIVE">
                Inactive Only ({programmes.filter((p) => p.status === 'INACTIVE').length})
              </option>
            </select>
          </div>

          {/* Sort Control */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 px-3 py-1.5 rounded-lg">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
            <span className="font-semibold text-slate-600">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent font-bold text-slate-800 focus:outline-none cursor-pointer"
            >
              <option value="name">Programme Name</option>
              <option value="code">Code</option>
              <option value="department">Faculty</option>
            </select>
          </div>
        </div>
      </div>

      {/* Programmes Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-[#7B241C] text-white text-xs font-semibold uppercase tracking-wider">
              <tr>
                <th className="p-4 border-b border-[#C99A2E]">Code</th>
                <th className="p-4 border-b border-[#C99A2E]">Programme Name</th>
                <th className="p-4 border-b border-[#C99A2E]">Faculty</th>
                <th className="p-4 border-b border-[#C99A2E]">Duration</th>
                <th className="p-4 border-b border-[#C99A2E] text-center">Courses</th>
                <th className="p-4 border-b border-[#C99A2E] text-center">Students</th>
                <th className="p-4 border-b border-[#C99A2E] text-center">Status</th>
                <th className="p-4 border-b border-[#C99A2E] text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800 font-sans">
              {filteredProgrammes.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-slate-500">
                    No programmes found matching your criteria.
                  </td>
                </tr>
              ) : (
                filteredProgrammes.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-4 font-mono font-bold text-[#7B241C]">{p.code}</td>
                    <td className="p-4 font-semibold text-slate-900">{p.name}</td>
                    <td className="p-4 text-xs text-slate-600 font-medium">{p.department}</td>
                    <td className="p-4 text-xs font-medium text-slate-700">{p.duration || '2 Years'}</td>
                    <td className="p-4 text-center font-mono font-semibold">{p._count.courses}</td>
                    <td className="p-4 text-center font-mono font-semibold">{p._count.students}</td>
                    <td className="p-4 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded text-xs font-bold ${
                          p.status === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-slate-100 text-slate-700 border border-slate-300'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {/* Modify / Edit Button */}
                        <button
                          onClick={() => handleOpenEditModal(p)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded-md transition-colors"
                          title="Modify Programme details"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Modify</span>
                        </button>

                        {/* Toggle Active / Deactivate Button */}
                        <button
                          onClick={() => handleToggleStatus(p)}
                          className={`inline-flex items-center gap-1 text-xs font-bold border px-2.5 py-1 rounded-md transition-colors ${
                            p.status === 'ACTIVE'
                              ? 'text-amber-700 bg-amber-50 hover:bg-amber-100 border-amber-200'
                              : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                          }`}
                          title={p.status === 'ACTIVE' ? 'Deactivate Programme' : 'Activate Programme'}
                        >
                          <Power className="w-3.5 h-3.5" />
                          <span>{p.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</span>
                        </button>

                        {/* Delete Button */}
                        <button
                          onClick={() => handleOpenDeleteModal(p)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2.5 py-1 rounded-md transition-colors"
                          title="Delete Programme"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ==================================================== */}
      {/* ADD / MODIFY PROGRAMME FORM MODAL                   */}
      {/* ==================================================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden animate-fade-up">
            <div className="bg-[#7B241C] p-5 text-white flex items-center justify-between">
              <h3 className="font-serif font-bold text-lg text-white">
                {editingId ? 'Modify Programme Details' : 'Add New Programme'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-300 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProgramme} className="p-6 space-y-4">
              {formError && (
                <div className="bg-rose-50 border-l-4 border-rose-600 p-3 rounded-r text-xs text-rose-800 font-medium">
                  {formError}
                </div>
              )}

              {/* Programme Code */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800 uppercase">
                  Programme Code <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g. MBA"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#7B241C]"
                />
              </div>

              {/* Programme Name */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800 uppercase">
                  Programme Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Master of Business Administration (MBA)"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7B241C]"
                />
              </div>

              {/* Faculty / Department */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800 uppercase">
                  Faculty <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={faculty}
                  onChange={(e) => setFaculty(e.target.value)}
                  placeholder="e.g. Faculty of Management Studies"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7B241C]"
                />
              </div>

              {/* Duration */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800 uppercase">
                  Duration <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="e.g. 2 Years"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7B241C]"
                />
              </div>

              {/* Status */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800 uppercase">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7B241C] cursor-pointer"
                >
                  <option value="ACTIVE">ACTIVE (Visible in Student Login Dropdown)</option>
                  <option value="INACTIVE">INACTIVE (Hidden from Student Login Dropdown)</option>
                </select>
              </div>

              {/* Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="px-5 py-2 rounded-lg text-xs font-bold bg-[#7B241C] hover:bg-[#641A12] text-white shadow-sm flex items-center gap-1.5"
                >
                  {formLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
                    </>
                  ) : (
                    editingId ? 'Update Programme' : 'Save Programme'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* SAFE DELETE / DEACTIVATE CONFIRMATION MODAL          */}
      {/* ==================================================== */}
      {isDeleteModalOpen && targetProgramme && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden animate-fade-up">
            <div className="p-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto border border-amber-300">
                {totalRelated > 0 ? (
                  <ShieldAlert className="w-7 h-7" />
                ) : (
                  <AlertTriangle className="w-7 h-7" />
                )}
              </div>

              <div>
                <h3 className="font-serif font-bold text-lg text-slate-900">
                  {totalRelated > 0 ? 'Programme Linked to Records' : 'Delete Programme Permanently?'}
                </h3>
                <p className="text-xs text-slate-600 mt-2 font-sans leading-relaxed">
                  {totalRelated > 0 ? (
                    <>
                      This programme (<strong className="font-mono">{targetProgramme.code}</strong>) is linked to{' '}
                      <strong className="text-slate-900">{totalRelated} student/result/course record(s)</strong>.
                      <br /><br />
                      You can <strong>Deactivate</strong> it (recommended) to hide it from student login, or perform a <strong>Force Delete</strong>.
                    </>
                  ) : (
                    <>
                      Are you sure you want to permanently delete <strong className="font-mono">{targetProgramme.code}</strong> ({targetProgramme.name})? This action cannot be undone.
                    </>
                  )}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="px-4 py-2.5 rounded-lg text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                >
                  Cancel
                </button>

                {totalRelated > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={handleDeactivateProgramme}
                      disabled={actionLoading}
                      className="px-4 py-2.5 rounded-lg text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition-colors shadow-sm flex items-center gap-1.5"
                    >
                      {actionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Power className="w-3.5 h-3.5" />}
                      Deactivate Programme
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProgramme(true)}
                      disabled={actionLoading}
                      className="px-3.5 py-2.5 rounded-lg text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-300 transition-colors shadow-sm flex items-center gap-1.5"
                    >
                      {actionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      Force Delete
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleDeleteProgramme(false)}
                    disabled={actionLoading}
                    className="px-4 py-2.5 rounded-lg text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors shadow-sm flex items-center gap-1.5"
                  >
                    {actionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                    Delete Programme
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
