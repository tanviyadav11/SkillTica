import { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { AlertTriangle, ShieldCheck, Send, MessageSquare, Plus, Trash2 } from 'lucide-react';

const AI_RESPONSES = [
    "I’m sorry you are dealing with this. You can submit a confidential report here for HR review.",
    "I can help you record this technical issue and send it to the support team for review.",
    "Thank you for reaching out. Let me ask a few quick questions to categorize this properly."
];

const SupportPage = () => {
    const { apiFetch } = useApp();
    const [tickets, setTickets] = useState([]);
    const [ticketError, setTicketError] = useState('');
    const [isLoadingTickets, setIsLoadingTickets] = useState(true);
    const [activeTicket, setActiveTicket] = useState(null);

    // Create New Ticket State
    const [isCreating, setIsCreating] = useState(false);
    const [urgency, setUrgency] = useState('Normal');
    const [isAnonymous, setIsAnonymous] = useState(false);
    const [issueText, setIssueText] = useState('');

    // Chat State
    const [chatMessages, setChatMessages] = useState([{ sender: 'ai', text: "Hi there. I'm your Guided Support Assistant. How can I help you today? You can report technical issues, or confidentially discuss workplace concerns." }]);
    const [chatInput, setChatInput] = useState('');
    const [stagedTicketContext, setStagedTicketContext] = useState(null);
    const chatEndRef = useRef(null);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [chatMessages]);

    useEffect(() => {
        let active = true;
        apiFetch('/support/tickets').then(data => { if (active) setTickets(data.tickets || []); })
            .catch(error => { if (active) setTicketError(error.message); })
            .finally(() => { if (active) setIsLoadingTickets(false); });
        return () => { active = false; };
    }, [apiFetch]);

    const persistTicket = async (title, description, ticketUrgency, anonymous = false) => {
        const data = await apiFetch('/support/tickets', {
            method: 'POST',
            body: JSON.stringify({ title, description, urgency: ticketUrgency, anonymous })
        });
        setTickets(prev => [data.ticket, ...prev]);
        return data.ticket;
    };

    const handleSendChat = (e) => {
        e.preventDefault();
        const input = chatInput.trim();
        if (!input) return;

        const userMessage = { sender: 'user', text: input };
        setChatMessages(prev => [...prev, userMessage]);
        setChatInput('');

        // AI Logic
        setTimeout(async () => {
            let aiText = "";
            try {

            // Handle confirmation if we were waiting for one
            if (stagedTicketContext && (input.toLowerCase() === 'yes' || input.toLowerCase().includes('yeah') || input.toLowerCase().includes('sure'))) {
                const newTicket = await persistTicket(stagedTicketContext.substring(0, 160), stagedTicketContext, urgency, urgency === 'Confidential' && isAnonymous);
                aiText = `I've successfully raised formal ticket ${newTicket.id} for human review. Our team will look into your concern.`;
                setStagedTicketContext(null); // Clear context
            } else {
                // Determine response based on input
                if (input.toLowerCase().includes('harass') || input.toLowerCase().includes('safe') || input.toLowerCase().includes('manager') || input.toLowerCase().includes('leave')) {
                    aiText = AI_RESPONSES[0];
                    setUrgency('Confidential');
                    setStagedTicketContext(input);
                    aiText += " Should I open a formal, confidential ticket for you?";
                } else if (input.toLowerCase().includes('bug') || input.toLowerCase().includes('access')) {
                    aiText = AI_RESPONSES[1];
                    const newTicket = await persistTicket(input.substring(0, 160), input, 'Normal');
                    aiText += ` Ticket ${newTicket.id} has been created.`;
                } else {
                    aiText = "Thank you for explaining. I've noted this down. Would you like me to open a formal ticket for human review?";
                    setStagedTicketContext(input);
                }
            }
            
            } catch (error) {
                setTicketError(error.message || 'Unable to create your ticket.');
                aiText = 'I could not submit the ticket. Please use the request form or try again.';
            }
            setChatMessages(prev => [...prev, { sender: 'ai', text: aiText }]);
        }, 800);
    };

    const handleDeleteTicket = async (event, ticket) => {
        event.stopPropagation();
        try {
            await apiFetch(`/support/tickets/${encodeURIComponent(ticket.id)}`, { method: 'DELETE' });
            setTickets(prev => prev.filter(item => item.id !== ticket.id));
            if (activeTicket?.id === ticket.id) setActiveTicket(null);
        } catch (error) {
            setTicketError(error.message || 'Unable to delete this ticket.');
        }
    };

    const handleCreateTicket = async () => {
        if (!issueText.trim()) return;
        setTicketError('');
        try {
            const newTicket = await persistTicket(issueText.trim().substring(0, 160), issueText.trim(), urgency, isAnonymous);
            setIsCreating(false);
            setIssueText('');
            setActiveTicket(newTicket);
            setChatMessages([{ sender: 'ai', text: `Your support ticket (${newTicket.id}) has been created and saved.` }]);
        } catch (error) {
            setTicketError(error.message || 'Unable to create your ticket.');
        }
    };

    return (
        <div className="animate-fade-in page-wrapper" style={{ height: 'calc(100vh - 40px)', display: 'flex', flexDirection: 'column' }}>
            <div className="page-header mb-4">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <h1 className="page-title flex items-center gap-2"><ShieldCheck style={{ color: 'var(--accent-primary)' }} /> Employee Support & Safety System</h1>
                        <p className="page-subtitle">Guided support, saved ticket tracking, and confidential reporting.</p>
                    </div>
                    <button className="btn btn-danger flex items-center gap-2" onClick={() => { setIsCreating(true); setUrgency('Confidential'); }}>
                        <AlertTriangle size={18} /> Emergency / Confidential Report
                    </button>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: '1.5rem', flex: 1, minHeight: 0 }}>
                {/* LEFT PANEL - TICKETS */}
                <div className="card" style={{ display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden' }}>
                    <div style={{ padding: '1rem', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h3 className="font-bold text-sm">Your Tickets</h3>
                        <button className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem' }} onClick={() => setIsCreating(true)}>
                            <Plus size={16} /> New
                        </button>
                    </div>
                    {ticketError && <p className="text-xs text-danger p-3" role="alert">{ticketError}</p>}
                    <div style={{ overflowY: 'auto', flex: 1, padding: '0.5rem' }}>
                        {isLoadingTickets && <p className="text-xs text-secondary p-3">Loading tickets…</p>}
                        {!isLoadingTickets && tickets.length === 0 && <p className="text-xs text-secondary p-3">No support tickets yet.</p>}
                        {tickets.map(t => (
                            <div key={t.id} onClick={() => { setActiveTicket(t); setIsCreating(false); }}
                                style={{
                                    padding: '0.75rem', borderRadius: 'var(--radius-md)', cursor: 'pointer', marginBottom: '0.5rem',
                                    background: activeTicket?.id === t.id ? 'var(--bg-tertiary)' : 'transparent',
                                    border: '1px solid', borderColor: activeTicket?.id === t.id ? 'var(--border-color)' : 'transparent'
                                }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                                    <span className="font-bold text-sm">{t.id}</span>
                                    <span style={{ fontSize: '0.7rem', color: t.status === 'Resolved' ? 'var(--success)' : t.status === 'Open' ? 'var(--accent-primary)' : 'var(--warning)' }}>
                                        {t.status}
                                    </span>
                                </div>
                                <div className="text-sm truncate mb-1" style={{ color: 'var(--text-primary)' }}>{t.title}</div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                                    <span>{t.timestamp ? new Date(t.timestamp).toLocaleString() : ''}</span>
                                    <span style={{ color: t.urgency === 'Confidential' ? 'var(--danger)' : t.urgency === 'High' ? 'var(--warning)' : 'var(--text-secondary)' }}>
                                        {t.urgency}
                                    </span>
                                    {t.status === 'Open' && <button type="button" aria-label={`Delete ticket ${t.id}`} className="btn btn-secondary" style={{ padding: '0.15rem 0.35rem' }} onClick={event => handleDeleteTicket(event, t)}><Trash2 size={13} /></button>}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* RIGHT PANEL - CHAT / WORKSPACE */}
                <div className="card" style={{ display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden' }}>
                    {isCreating ? (
                        <div style={{ padding: '1.5rem', overflowY: 'auto' }}>
                            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                                <MessageSquare size={20} /> Create New Request
                            </h2>
                            {urgency === 'Confidential' && (
                                <div className="p-4 mb-4 rounded-lg" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: 'var(--danger)' }}>
                                    <h4 className="font-bold flex items-center gap-2 mb-1"><ShieldCheck size={16} /> Confidential Reporting Enabled</h4>
                                    <p className="text-sm">Your report will be stored as confidential. Your identity is hidden from ticket list responses when anonymous reporting is selected.</p>
                                </div>
                            )}

                            <div className="form-group mb-4">
                                <label className="form-label">How can we help? (AI will automatically categorize)</label>
                                <textarea className="form-control" rows="4" placeholder="Describe your issue or concern..." value={issueText} onChange={e => setIssueText(e.target.value)} />
                            </div>

                            <div className="grid grid-cols-2 gap-4 mb-6">
                                <div className="form-group">
                                    <label className="form-label">Urgency Level</label>
                                    <select className="form-control" value={urgency} onChange={e => { setUrgency(e.target.value); if (e.target.value !== 'Confidential') setIsAnonymous(false); }}>
                                        <option value="Normal">Normal (Technical, Minor Requests)</option>
                                        <option value="High">High Priority (Blocking work)</option>
                                        <option value="Confidential">Confidential / Sensitive</option>
                                    </select>
                                </div>
                                {urgency === 'Confidential' && (
                                    <div className="form-group flex justify-center items-center h-full pt-4">
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input type="checkbox" checked={isAnonymous} onChange={e => setIsAnonymous(e.target.checked)} />
                                            <span className="font-bold text-sm">Submit Anonymously</span>
                                        </label>
                                    </div>
                                )}
                            </div>

                            <div className="flex justify-end gap-2">
                                <button className="btn btn-secondary" onClick={() => setIsCreating(false)}>Cancel</button>
                                <button className="btn btn-primary" onClick={handleCreateTicket}>Submit Request</button>
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* CHAT INTERFACE */}
                            <div style={{ flex: 1, padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <div style={{ textAlign: 'center', marginBottom: '1rem' }}>
                                    <div className="text-xs text-secondary bg-gray-800 rounded-full px-3 py-1 inline-block" style={{ background: 'var(--bg-tertiary)' }}>
                                        Guided Support Assistant · Ticket submission is connected to the database.
                                    </div>
                                </div>
                                {chatMessages.map((msg, idx) => (
                                    <div key={idx} style={{ alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start', maxWidth: '80%' }}>
                                        <div style={{
                                            padding: '0.75rem 1rem',
                                            borderRadius: 'var(--radius-lg)',
                                            background: msg.sender === 'user' ? 'var(--accent-primary)' : 'var(--bg-tertiary)',
                                            color: msg.sender === 'user' ? '#fff' : 'var(--text-primary)',
                                            borderBottomRightRadius: msg.sender === 'user' ? 4 : 'var(--radius-lg)',
                                            borderBottomLeftRadius: msg.sender === 'ai' ? 4 : 'var(--radius-lg)'
                                        }}>
                                            <div className="text-sm">{msg.text}</div>
                                        </div>
                                        <div style={{ fontSize: '0.65rem', color: 'var(--text-tertiary)', marginTop: '0.25rem', textAlign: msg.sender === 'user' ? 'right' : 'left' }}>
                                            {msg.sender === 'user' ? 'You' : 'Support Agent (AI)'}
                                        </div>
                                    </div>
                                ))}
                                <div ref={chatEndRef} />
                            </div>
                            {/* CHAT INPUT */}
                            <div style={{ padding: '1rem', borderTop: '1px solid var(--border-color)' }}>
                                <form onSubmit={handleSendChat} style={{ display: 'flex', gap: '0.5rem' }}>
                                    <input type="text" className="form-control" placeholder="Ask for help or describe an issue..." style={{ flex: 1 }}
                                        value={chatInput} onChange={e => setChatInput(e.target.value)} />
                                    <button type="submit" className="btn btn-primary" style={{ padding: '0 1rem' }} disabled={!chatInput.trim()}>
                                        <Send size={18} />
                                    </button>
                                </form>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SupportPage;
