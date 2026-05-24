import { useState, useEffect, useCallback } from 'react';
import {
  getChallenges,
  createChallenge,
  deleteChallenge,
  getMyGroupChallenges,
  createGroupChallenge,
  getGroupChallengeScoreboard,
} from '../api/challengeApi';
import {
  getMyStudyGroups,
  getPublicStudyGroups,
  joinStudyGroupByInviteCode,
  joinStudyGroupById,
  createStudyGroup,
} from '../api/studyGroupApi';
import ChallengeCard from '../components/profile/ChallengeCard';
import toast from 'react-hot-toast';
import { FiPlus, FiTarget } from 'react-icons/fi';

const CHALLENGE_TYPES = [
  { value: 'books_count', label: 'Books to read', placeholder: 'e.g., 12' },
  { value: 'pages_count', label: 'Pages to read', placeholder: 'e.g., 1000' },
  { value: 'hours_count', label: 'Hours of reading', placeholder: 'e.g., 50' },
  { value: 'streak_days', label: 'Day streak', placeholder: 'e.g., 30' },
];

const ChallengesPage = () => {
  const [challenges, setChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [tab, setTab] = useState('active');
  const [groups, setGroups] = useState([]);
  const [groupChallenges, setGroupChallenges] = useState([]);
  const [publicGroups, setPublicGroups] = useState([]);
  const [activeScoreboard, setActiveScoreboard] = useState(null);
  const [inviteCode, setInviteCode] = useState('');
  const [joiningGroup, setJoiningGroup] = useState(false);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupIsPublic, setNewGroupIsPublic] = useState(false);
  const [form, setForm] = useState({
    title: '',
    type: 'books_count',
    target: '',
    endDate: '',
  });
  const [groupForm, setGroupForm] = useState({
    groupId: '',
    title: '',
    target: '',
    endDate: '',
  });

  const fetchChallenges = useCallback(async () => {
    try {
      const [res, groupsRes, groupChallengesRes] = await Promise.all([
        getChallenges(tab),
        getMyStudyGroups(),
        getMyGroupChallenges(),
      ]);
      const publicRes = await getPublicStudyGroups(8);
      setChallenges(res.data.data.challenges);
      setGroups(groupsRes.data.data.groups || []);
      setGroupChallenges(groupChallengesRes.data.data.challenges || []);
      setPublicGroups(publicRes.data.data.groups || []);
    } catch {
      toast.error('Failed to load challenges');
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    setLoading(true);
    fetchChallenges();
  }, [fetchChallenges]);

  useEffect(() => {
    if (groups.length > 0 && !groupForm.groupId) {
      setGroupForm((prev) => ({ ...prev, groupId: groups[0]._id }));
    }
  }, [groups, groupForm.groupId]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title || !form.target || !form.endDate) {
      toast.error('All fields are required');
      return;
    }

    try {
      await createChallenge({
        title: form.title,
        type: form.type,
        target: parseInt(form.target),
        startDate: new Date().toISOString(),
        endDate: new Date(form.endDate).toISOString(),
      });
      toast.success('Challenge created!');
      setShowForm(false);
      setForm({ title: '', type: 'books_count', target: '', endDate: '' });
      fetchChallenges();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create challenge');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteChallenge(id);
      setChallenges((prev) => prev.filter((c) => c._id !== id));
      toast.success('Challenge deleted');
    } catch {
      toast.error('Failed to delete challenge');
    }
  };

  const handleCreateGroupChallenge = async (e) => {
    e.preventDefault();
    if (groups.length === 0) {
      toast.error('Join or create a study group first');
      return;
    }
    if (!groupForm.groupId) {
      toast.error('Select a study group first');
      return;
    }
    if (!groupForm.title || !groupForm.target || !groupForm.endDate) {
      toast.error('Please fill title, target and end date');
      return;
    }

    try {
      await createGroupChallenge(groupForm.groupId, {
        title: groupForm.title,
        target: parseInt(groupForm.target, 10),
        endDate: new Date(groupForm.endDate).toISOString(),
      });
      toast.success('Group challenge created');
      setShowGroupForm(false);
      setGroupForm({ groupId: '', title: '', target: '', endDate: '' });
      fetchChallenges();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create group challenge');
    }
  };

  const handleViewScoreboard = async (challenge) => {
    try {
      const res = await getGroupChallengeScoreboard(challenge.group._id, challenge._id);
      setActiveScoreboard({ challenge, ...res.data.data });
    } catch {
      toast.error('Could not load scoreboard');
    }
  };

  const handleJoinGroup = async (e) => {
    e.preventDefault();
    const code = inviteCode.trim().toUpperCase();
    if (!code) {
      toast.error('Enter an invite code');
      return;
    }
    setJoiningGroup(true);
    try {
      await joinStudyGroupByInviteCode(code);
      toast.success('Joined study group');
      setInviteCode('');
      fetchChallenges();
      setShowGroupForm(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to join group');
    } finally {
      setJoiningGroup(false);
    }
  };

  const handleJoinPublicGroup = async (groupId) => {
    try {
      await joinStudyGroupById(groupId);
      toast.success('Joined study group');
      await fetchChallenges();
      setShowGroupForm(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to join group');
    }
  };

  const handleCopyInviteCode = async (code) => {
    const value = String(code || '').trim();
    if (!value) {
      toast.error('Invite code not available');
      return;
    }
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const tmp = document.createElement('textarea');
        tmp.value = value;
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand('copy');
        document.body.removeChild(tmp);
      }
      toast.success('Invite code copied');
    } catch {
      toast.error('Could not copy invite code');
    }
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    const name = newGroupName.trim();
    if (!name) {
      toast.error('Enter a group name');
      return;
    }
    setCreatingGroup(true);
    try {
      await createStudyGroup({ name, isPublic: newGroupIsPublic });
      toast.success('Group created');
      setNewGroupName('');
      setNewGroupIsPublic(false);
      await fetchChallenges();
      setShowGroupForm(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create group');
    } finally {
      setCreatingGroup(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <FiTarget className="text-2xl text-indigo-600" />
          <h1 className="text-2xl font-bold text-gray-900">Reading Challenges</h1>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium"
        >
          <FiPlus /> New Challenge
        </button>
      </div>

      {/* Create form */}
      {showForm && (
        <form onSubmit={handleCreate} className="bg-white border border-gray-200 rounded-xl p-4 mb-6 space-y-3">
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Challenge name (e.g., Read 12 books in 2025)"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            maxLength={200}
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
            >
              {CHALLENGE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
            <input
              type="number"
              value={form.target}
              onChange={(e) => setForm({ ...form, target: e.target.value })}
              placeholder={CHALLENGE_TYPES.find((t) => t.value === form.type)?.placeholder}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              min={1}
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">End date</label>
            <input
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              min={new Date().toISOString().split('T')[0]}
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700"
            >
              Create Challenge
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm hover:bg-gray-200"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Tabs */}
      <div className="flex gap-1 mb-4 border-b border-gray-200">
        {['active', 'completed', 'all'].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize ${
              tab === t
                ? 'text-indigo-600 border-b-2 border-indigo-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {t === 'all' ? 'All' : t}
          </button>
        ))}
      </div>

      {/* Challenge list */}
      {loading ? (
        <div className="text-center text-gray-500 py-8">Loading...</div>
      ) : challenges.length === 0 ? (
        <div className="text-center py-12">
          <FiTarget className="text-4xl text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 text-sm">
            {tab === 'active' ? 'No active challenges. Create one to get started!' : 'No challenges found.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {challenges.map((c) => (
            <ChallengeCard key={c._id} challenge={c} onDelete={handleDelete} />
          ))}
        </div>
      )}

      <section className="mt-10 border-t border-gray-200 pt-8">
        {groups.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-xl p-4 mb-4">
            <p className="text-sm font-semibold text-gray-900 mb-2">Your groups</p>
            <div className="space-y-2">
              {groups.map((group) => (
                <div key={group._id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-gray-700 truncate">{group.name}</span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        group.isPublic
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {group.isPublic ? 'Public' : 'Private'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-2">
                    <span className="text-gray-500 min-w-0 truncate">
                      Invite code: <span className="font-mono text-gray-700">{group.inviteCode}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyInviteCode(group.inviteCode)}
                      className="px-3 py-2 rounded-md bg-gray-100 text-gray-700 hover:bg-gray-200 text-xs shrink-0"
                    >
                      Copy
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {groups.length === 0 && (
          <form onSubmit={handleCreateGroup} className="bg-white border border-gray-200 rounded-xl p-4 mb-4">
            <p className="text-sm font-semibold text-gray-900 mb-2">Create your first study group</p>
            <div className="flex gap-2 mb-3">
              <input
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="e.g. Physics Sprint Squad"
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
                maxLength={100}
              />
            </div>
            <div className="flex items-center justify-between mb-3 text-sm">
              <div>
                <p className="font-medium text-gray-800">Group visibility</p>
                <p className="text-xs text-gray-500">
                  Private groups are joinable only via invite code.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={newGroupIsPublic}
                  onChange={(e) => setNewGroupIsPublic(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-sm text-gray-700">Public</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={creatingGroup}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              {creatingGroup ? 'Creating...' : `Create ${newGroupIsPublic ? 'Public' : 'Private'} Group`}
            </button>
          </form>
        )}

        <form onSubmit={handleJoinGroup} className="bg-white border border-gray-200 rounded-xl p-4 mb-4">
          <p className="text-sm font-semibold text-gray-900 mb-2">Join a group by invite code</p>
          <div className="flex gap-2">
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="e.g. SQUAD123"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm uppercase"
              maxLength={20}
            />
            <button
              type="submit"
              disabled={joiningGroup}
              className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm hover:bg-black disabled:opacity-60"
            >
              {joiningGroup ? 'Joining...' : 'Join'}
            </button>
          </div>
        </form>

        {publicGroups.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-xl p-4 mb-4">
            <p className="text-sm font-semibold text-gray-900 mb-2">Public groups you can join</p>
            <div className="space-y-2">
              {publicGroups
                .filter((group) => !groups.some((mine) => mine._id === group._id))
                .slice(0, 5)
                .map((group) => (
                  <div key={group._id} className="flex items-center justify-between gap-2 text-sm">
                    <div>
                      <p className="text-gray-800 font-medium">{group.name}</p>
                      <p className="text-gray-500 text-xs">{group.memberCount || 0} members</p>
                    </div>
                    <button
                      onClick={() => handleJoinPublicGroup(group._id)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                    >
                      Join
                    </button>
                  </div>
                ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Group challenges (friends / squads)</h2>
            <p className="text-sm text-gray-500">Create a shared pages-read sprint with your study group.</p>
          </div>
          <button
            onClick={() => {
              if (groups.length === 0) {
                toast.error('No study groups found. Join or create one first.');
                return;
              }
              setShowGroupForm((prev) => !prev);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium"
          >
            <FiPlus /> New Group Challenge
          </button>
        </div>

        {showGroupForm && (
          <form onSubmit={handleCreateGroupChallenge} className="bg-white border border-gray-200 rounded-xl p-4 mb-4 space-y-3">
            <select
              value={groupForm.groupId}
              onChange={(e) => setGroupForm({ ...groupForm, groupId: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            >
              <option value="">Choose a study group</option>
              {groups.map((group) => (
                <option key={group._id} value={group._id}>{group.name}</option>
              ))}
            </select>
            <input
              type="text"
              value={groupForm.title}
              onChange={(e) => setGroupForm({ ...groupForm, title: e.target.value })}
              placeholder="Challenge name (e.g., Physics Sprint Week 1)"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                value={groupForm.target}
                onChange={(e) => setGroupForm({ ...groupForm, target: e.target.value })}
                placeholder="Target pages"
                min={1}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
              <input
                type="date"
                value={groupForm.endDate}
                onChange={(e) => setGroupForm({ ...groupForm, endDate: e.target.value })}
                min={new Date().toISOString().split('T')[0]}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700">
              Create Group Challenge
            </button>
          </form>
        )}

        {groupChallenges.length === 0 ? (
          <div className="text-sm text-gray-500 bg-gray-50 rounded-xl p-4">
            No active group challenges yet. Join or create a study group and start a squad sprint.
          </div>
        ) : (
          <div className="space-y-3">
            {groupChallenges.map((challenge) => (
              <div key={challenge._id} className="bg-white border border-gray-200 rounded-xl p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm text-gray-500">{challenge.group?.name || 'Study Group'}</p>
                    <h3 className="font-semibold text-gray-900">{challenge.title}</h3>
                    <p className="text-xs text-gray-500">Target: {challenge.target} pages</p>
                  </div>
                  <button
                    onClick={() => handleViewScoreboard(challenge)}
                    className="px-3 py-2 text-sm bg-indigo-50 text-indigo-700 rounded-lg hover:bg-indigo-100"
                  >
                    View scoreboard
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeScoreboard && (
          <div className="mt-5 bg-indigo-50 border border-indigo-100 rounded-xl p-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold text-indigo-900">{activeScoreboard.challenge.title}</h3>
              <span className="text-sm text-indigo-700">
                {activeScoreboard.metric.current}/{activeScoreboard.metric.target} pages
              </span>
            </div>
            <div className="h-2 bg-indigo-100 rounded-full overflow-hidden mb-3">
              <div className="h-full bg-indigo-600" style={{ width: `${activeScoreboard.metric.progress}%` }} />
            </div>
            <div className="space-y-1">
              {activeScoreboard.members?.map((member) => (
                <div key={member.userId} className="flex items-center justify-between text-sm">
                  <span className="text-indigo-900">{member.name}</span>
                  <span className="text-indigo-700">{member.pagesRead} pages</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default ChallengesPage;
