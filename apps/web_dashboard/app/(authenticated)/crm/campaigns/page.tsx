"use client";

import React, { useState } from 'react';
import { Send, Image, LayoutTemplate, MessageSquare } from 'lucide-react';

export default function MarketingCampaigns() {
  const [step, setStep] = useState(1);
  const [segment, setSegment] = useState("High Spenders");
  const [message, setMessage] = useState("Hey {Name}! We miss you. Come back this weekend for a specialized 20% discount on your favorite Veg Burger. Show this message to redeem.");

  return (
    <div className="min-h-screen bg-slate-900 text-white p-8 font-sans">
      <div className="max-w-5xl mx-auto">
        
        <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-pink-400 to-rose-400 mb-2">
          Create Campaign
        </h1>
        <p className="text-slate-400 mb-8">Reach out to your customers via WhatsApp or SMS.</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          
          {/* Editor */}
          <div className="space-y-6">
            
            {/* Step 1: Audience */}
            <div className="p-6 rounded-2xl border border-white/10 bg-white/5">
              <label className="block text-sm font-bold text-slate-300 mb-3 uppercase tracking-wider">To Audience</label>
              <div className="flex flex-wrap gap-2">
                {['High Spenders', 'Dormant', 'Regulars', 'All Customers'].map((s) => (
                  <button
                    key={s}
                    onClick={() => setSegment(s)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium border transition-all ${segment === s ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-500'}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2: Content */}
            <div className="p-6 rounded-2xl border border-white/10 bg-white/5">
              <label className="block text-sm font-bold text-slate-300 mb-3 uppercase tracking-wider">Message</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full h-40 bg-slate-800 border border-slate-700 rounded-xl p-4 text-slate-200 focus:ring-2 focus:ring-pink-500 outline-none resize-none"
              />
              <div className="flex gap-2 mt-4">
                <button className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 text-sm transition-colors">
                  <Image size={16} /> Add Image
                </button>
                <button className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 text-sm transition-colors">
                  <LayoutTemplate size={16} /> Use Template
                </button>
              </div>
            </div>

            <button className="w-full py-4 bg-gradient-to-r from-pink-600 to-rose-600 rounded-xl font-bold text-lg hover:shadow-lg hover:shadow-pink-500/25 transition-all flex items-center justify-center gap-2">
              <Send size={20} /> Launch Campaign
            </button>

          </div>

          {/* Preview */}
          <div className="relative">
             <div className="sticky top-8">
               <h3 className="text-slate-400 font-bold mb-4 uppercase text-xs tracking-wider">Preview</h3>
               
               {/* Phone Mockup */}
               <div className="w-[320px] mx-auto bg-black rounded-[3rem] p-4 border-[8px] border-slate-800 shadow-2xl">
                 <div className="bg-[#0b141a] h-[550px] rounded-[2rem] overflow-hidden relative">
                   
                   {/* WhatsApp Header */}
                   <div className="bg-[#202c33] p-4 flex items-center gap-3">
                     <div className="w-8 h-8 rounded-full bg-indigo-500 flex items-center justify-center text-xs">M</div>
                     <span className="text-slate-200 font-medium text-sm">Maa Pizza</span>
                   </div>

                   {/* Message Bubble */}
                   <div className="p-4">
                     <div className="bg-[#202c33] p-3 rounded-lg rounded-tl-none max-w-[85%]">
                       <p className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                         {message.replace("{Name}", "Rahul")}
                       </p>
                       <p className="text-[10px] text-slate-500 text-right mt-1">10:30 AM</p>
                     </div>
                   </div>

                 </div>
               </div>

             </div>
          </div>

        </div>
      </div>
    </div>
  );
}
