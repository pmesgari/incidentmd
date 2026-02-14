import React, { useState } from 'react';

interface SilenceModalProps {
    onClose: () => void;
    onSubmit: (duration: string, comment: string) => void;
}

const SilenceModal: React.FC<SilenceModalProps> = ({ onClose, onSubmit }) => {
    const [duration, setDuration] = useState('1h');
    const [comment, setComment] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSubmit(duration, comment);
    };

    return (
        <div className="incident-md-modal-backdrop">
            <div className="incident-md-modal-content">
                <form onSubmit={handleSubmit}>
                    <h4>Silence Alert</h4>
                    <div className="incident-md-form-group">
                        <label htmlFor="duration">Duration</label>
                        <select id="duration" value={duration} onChange={(e) => setDuration(e.target.value)}>
                            <option value="30m">30 Minutes</option>
                            <option value="1h">1 Hour</option>
                            <option value="2h">2 Hours</option>
                            <option value="1d">1 Day</option>
                        </select>
                    </div>
                    <div className="incident-md-form-group">
                        <label htmlFor="comment">Comment</label>
                        <input 
                            type="text" 
                            id="comment" 
                            value={comment} 
                            onChange={(e) => setComment(e.target.value)} 
                            placeholder="e.g., Investigating issue"
                            required
                        />
                    </div>
                    <div className="incident-md-modal-actions">
                        <button type="button" onClick={onClose}>Cancel</button>
                        <button type="submit">Silence</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default SilenceModal;
