import React, { useEffect, useState } from 'react';
import { Trophy, Medal } from 'lucide-react';
import * as store from '../services/platformStore';
import Avatar from '../components/common/Avatar';

export default function LeaderboardPage() {
  const [rankings, setRankings] = useState([]);

  useEffect(() => {
    store.getLeaderboardRankings().then(setRankings);
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl flex items-center gap-2">
          <Trophy className="w-6 h-6 text-amber-400" /> Leaderboard
        </h1>
        <p className="text-sm text-slate-400">Top players ranked by virtual coins earned and wins.</p>
      </div>

      <div className="glass-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/10 text-xs uppercase text-slate-400">
            <tr>
              <th className="px-5 py-4">Rank</th>
              <th className="px-5 py-4">Player</th>
              <th className="px-5 py-4">Games</th>
              <th className="px-5 py-4">Wins</th>
              <th className="px-5 py-4">Win %</th>
              <th className="px-5 py-4 text-right">Coins Earned</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {rankings.map((row) => (
              <tr key={row.userId} className="hover:bg-white/[0.03]">
                <td className="px-5 py-3.5 font-display font-bold">
                  {row.rank <= 3 ? (
                    <span className="inline-flex items-center gap-1 text-amber-400">
                      <Medal className="w-4 h-4" /> #{row.rank}
                    </span>
                  ) : (
                    `#${row.rank}`
                  )}
                </td>
                <td className="px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    <Avatar src={row.avatar} alt={row.username} className="w-8 h-8 rounded-full" />
                    <span className="font-semibold">{row.username}</span>
                  </div>
                </td>
                <td className="px-5 py-3.5">{row.gamesPlayed}</td>
                <td className="px-5 py-3.5 text-emerald-400 font-semibold">{row.wins}</td>
                <td className="px-5 py-3.5 text-cyan-300">{row.winRate}%</td>
                <td className="px-5 py-3.5 text-right font-bold text-amber-300">{row.totalCoinsEarned.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
