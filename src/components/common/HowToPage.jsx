import React from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../Layout/Navbar';
import './HowToPage.css';

const steps = [
  { number: '01', title: 'Create a watch room', body: 'From the lobby, choose Create a Room, paste a YouTube video link and create your room. SynCorrazon gives the room a short code you can share.' },
  { number: '02', title: 'Invite someone or join', body: 'Share the room link or six-character code with your friend. They can open the link or enter the code using Join a Room.' },
  { number: '03', title: 'Know who leads playback', body: 'The room leader is the person whose playback controls drive the shared session. When the leader pauses, everyone else pauses at that playback position. When the leader resumes, the others follow and resynchronize. If playback drifts, use Resync to catch up.' },
  { number: '04', title: 'Chat while you watch', body: 'Open the room chat to send messages. Live comments can float briefly over the video; turn them off whenever you want fewer distractions.' },
  { number: '05', title: 'Make the player comfortable', body: 'Use fullscreen for a larger view, switch the video presentation between portrait and landscape where supported, and use the room controls to return to the normal layout.' },
  { number: '06', title: 'Manage your account and rooms', body: 'Open Settings to update your profile and appearance. Active Rooms lists rooms you have joined so you can return to one or leave it. Reports lets you check submitted issues or send a new one.' },
];

const HowToPage = () => (
  <div className="how-to-page">
    <Navbar />
    <main className="how-to-main">
      <header className="how-to-hero"><p className="how-to-eyebrow">A quick tour</p><h1>How to use SynCorrazon</h1><p>Everything you need to start a shared watch session, stay in sync and make the room yours.</p></header>
      <section className="how-to-steps" aria-label="How SynCorrazon works">
        {steps.map((step) => <article className="how-to-step" key={step.number}><span className="how-to-step-number">{step.number}</span><div><h2>{step.title}</h2><p>{step.body}</p></div></article>)}
      </section>
      <section className="how-to-next"><div><h2>Ready for movie night?</h2><p>Create a room or jump back into one that's already active.</p></div><div><Link to="/create-room">Create a room</Link><Link to="/active-rooms">View active rooms</Link></div></section>
    </main>
  </div>
);

export default HowToPage;
