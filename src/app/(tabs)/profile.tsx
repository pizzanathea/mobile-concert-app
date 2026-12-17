import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Heart,
  KeyRound,
  LogOut,
  Pencil,
  Receipt,
  Ticket,
} from 'lucide-react-native';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBrandHeader } from '@/components/AppBrandHeader';
import { ApiError, ApiNetworkError } from '@/hooks/services/api';
import {
  changePassword,
  fetchCurrentUser,
  getCachedUser,
  isSignedIn,
  signOut,
  updateProfile,
  type AuthUser,
} from '@/services/auth';
import { fetchFavorites } from '@/services/favorites';
import { fetchOrders } from '@/services/orders';
import { fetchTickets } from '@/services/tickets';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ZF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function ProfileTabScreen() {
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<AuthUser | null>(() => getCachedUser());
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activePassesCount, setActivePassesCount] = useState<number | null>(null);
  const [ordersCount, setOrdersCount] = useState<number | null>(null);
  const [favoritesCount, setFavoritesCount] = useState<number | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [nameInput, setNameInput] = useState(() => getCachedUser()?.name ?? '');
  const [emailInput, setEmailInput] = useState(() => getCachedUser()?.email ?? '');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const loadAccountData = useCallback(async (isPullRefresh = false) => {
    const cached = getCachedUser();
    if (cached && !isPullRefresh) {
      setUser(cached);
      setNameInput((prev) => prev || cached.name);
      setEmailInput((prev) => prev || cached.email);
    }
    if (!isSignedIn()) {
      setUser(null);
      setActivePassesCount(null);
      setOrdersCount(null);
      setFavoritesCount(null);
      return;
    }

    if (isPullRefresh) {
      setRefreshing(true);
    } else {
      setLoading((prev) => prev || !cached);
    }

    try {
      const [userRes, ticketsRes, ordersRes, favRes] = await Promise.allSettled([
        fetchCurrentUser(),
        fetchTickets(),
        fetchOrders(),
        fetchFavorites(),
      ]);

      if (userRes.status === 'fulfilled') {
        setUser(userRes.value);
        setNameInput(userRes.value.name);
        setEmailInput(userRes.value.email);
      }
      if (ticketsRes.status === 'fulfilled') {
        setActivePassesCount(ticketsRes.value.filter((t) => t.status === 'valid').length);
      }
      if (ordersRes.status === 'fulfilled') {
        setOrdersCount(ordersRes.value.length);
      }
      if (favRes.status === 'fulfilled') {
        setFavoritesCount(favRes.value.event_ids.length);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadAccountData(false);
    }, [loadAccountData])
  );

  async function handleSaveProfile() {
    const cleanName = nameInput.trim();
    const cleanEmail = emailInput.trim();
    if (!cleanName || !cleanEmail) {
      setProfileError('Full name and email address are required.');
      return;
    }
    setProfileBusy(true);
    setProfileError(null);
    setProfileSuccess(null);
    try {
      const updated = await updateProfile({ name: cleanName, email: cleanEmail });
      setUser(updated);
      setNameInput(updated.name);
      setEmailInput(updated.email);
      setProfileSuccess('Profile updated successfully.');
    } catch (error) {
      if (error instanceof ApiNetworkError) {
        setProfileError('Cannot reach the backend server.');
      } else if (error instanceof ApiError) {
        setProfileError(error.message);
      } else {
        setProfileError('Failed to update profile.');
      }
    } finally {
      setProfileBusy(false);
    }
  }

  async function handleChangePassword() {
    if (!currentPassword || !newPassword) {
      setPasswordError('Current and new passwords are required.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password confirmation does not match.');
      return;
    }
    setPasswordBusy(true);
    setPasswordError(null);
    setPasswordSuccess(null);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Password updated successfully.');
    } catch (error) {
      if (error instanceof ApiNetworkError) {
        setPasswordError('Cannot reach the backend server.');
      } else if (error instanceof ApiError) {
        setPasswordError(error.message);
      } else {
        setPasswordError('Failed to update password.');
      }
    } finally {
      setPasswordBusy(false);
    }
  }

  function handleLogout() {
    signOut();
    router.replace('/(auth)/login');
  }

  return (
    <SafeAreaView className="flex-1 bg-[#080706]" edges={['top', 'left', 'right']}>
      <StatusBar style="light" />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          alignItems: 'center',
          paddingHorizontal: 20,
          paddingTop: 14,
          paddingBottom: Math.max(insets.bottom + 104, 120),
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadAccountData(true)}
            tintColor="#FBBF24"
          />
        }
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View className="w-full max-w-[640px]">
          <AppBrandHeader section="PROFILE" />

          <Animated.View entering={FadeInDown.duration(340)}>
            {/* Member Identity Header */}
            {loading && !user ? (
              <View className="items-center py-14">
                <ActivityIndicator color="#FBBF24" />
              </View>
            ) : user ? (
              <View className="pt-2">
                <View className="flex-row items-center">
                  <View className="h-16 w-16 items-center justify-center rounded-full border border-[#FBBF24]/40 bg-[#1A150B]">
                    <Text className="text-[20px] font-black tracking-[-0.5px] text-[#FBBF24]">
                      {getInitials(user.name)}
                    </Text>
                  </View>
                  <View className="ml-4 flex-1">
                    <Text
                      className="text-[22px] font-black tracking-[-0.5px] text-white"
                      numberOfLines={1}>
                      {user.name}
                    </Text>
                    <Text className="mt-0.5 text-[13px] text-[#A1A1AA]" numberOfLines={1}>
                      {user.email}
                    </Text>
                  </View>
                </View>

                {/* Clean Live Stats Strip */}
                <View className="mt-6 flex-row border-y border-white/10 py-4">
                  <Pressable
                    className="flex-1 items-center active:opacity-70"
                    onPress={() => router.push('/(tabs)/tickets')}>
                    <Text className="text-[22px] font-black text-white">
                      {activePassesCount === null ? '—' : activePassesCount}
                    </Text>
                    <Text className="mt-0.5 font-mono text-[9px] font-semibold uppercase tracking-[1.6px] text-[#71717A]">
                      ACTIVE PASSES
                    </Text>
                  </Pressable>

                  <View className="w-px bg-white/10" />

                  <Pressable
                    className="flex-1 items-center active:opacity-70"
                    onPress={() => router.push('/orders')}>
                    <Text className="text-[22px] font-black text-white">
                      {ordersCount === null ? '—' : ordersCount}
                    </Text>
                    <Text className="mt-0.5 font-mono text-[9px] font-semibold uppercase tracking-[1.6px] text-[#71717A]">
                      ORDERS
                    </Text>
                  </Pressable>

                  <View className="w-px bg-white/10" />

                  <Pressable
                    className="flex-1 items-center active:opacity-70"
                    onPress={() => router.push('/favorites' as never)}>
                    <Text className="text-[22px] font-black text-[#FBBF24]">
                      {favoritesCount === null ? '—' : favoritesCount}
                    </Text>
                    <Text className="mt-0.5 font-mono text-[9px] font-semibold uppercase tracking-[1.6px] text-[#71717A]">
                      FAVORITES
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View className="rounded-2xl border border-white/10 bg-[#121110] p-6">
                <Text className="text-[18px] font-black text-white">Sign in to Z FEST</Text>
                <Text className="mt-1.5 text-[13px] leading-[19px] text-[#A1A1AA]">
                  Sign in to book stadium seats, pay via Midtrans, and access your QR passes.
                </Text>
                <Pressable
                  className="mt-5 h-12 items-center justify-center rounded-xl bg-[#FBBF24] active:opacity-85"
                  onPress={() => router.replace('/(auth)/login')}>
                  <Text className="text-[12px] font-black tracking-[1.5px] text-[#080706]">
                    SIGN IN
                  </Text>
                </Pressable>
              </View>
            )}

            {/* Account Section */}
            {user ? (
              <View className="mt-7">
                <Text className="mb-2.5 px-1 font-mono text-[10px] font-bold uppercase tracking-[2.2px] text-[#71717A]">
                  ACCOUNT
                </Text>
                <View className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121110]">
                  {/* Edit Profile Row */}
                  <View>
                    <Pressable
                      className="flex-row items-center px-4 py-4 active:bg-white/[0.03]"
                      onPress={() => {
                        setEditOpen((v) => !v);
                        setProfileError(null);
                        setProfileSuccess(null);
                      }}>
                      <Pencil color="#FBBF24" size={18} strokeWidth={1.9} />
                      <View className="ml-4 flex-1">
                        <Text className="text-[14px] font-bold text-white">Edit Profile</Text>
                        <Text className="mt-0.5 text-[12px] text-[#8E8E93]">
                          Display name and email address
                        </Text>
                      </View>
                      {editOpen ? (
                        <ChevronUp color="#FBBF24" size={18} />
                      ) : (
                        <ChevronDown color="#52525B" size={18} />
                      )}
                    </Pressable>

                    {editOpen ? (
                      <View className="gap-3.5 border-t border-white/[0.07] bg-[#0D0C0B] px-4 py-4">
                        {profileError ? (
                          <View className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5">
                            <Text className="text-[12px] text-[#FCA5A5]">{profileError}</Text>
                          </View>
                        ) : null}
                        {profileSuccess ? (
                          <View className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5">
                            <Text className="text-[12px] text-[#86EFAC]">{profileSuccess}</Text>
                          </View>
                        ) : null}

                        <View>
                          <Text className="mb-1.5 text-[11px] font-semibold text-[#A1A1AA]">
                            Full Name
                          </Text>
                          <TextInput
                            className="h-11 rounded-xl border border-white/10 bg-[#151412] px-3.5 text-[14px] text-white"
                            onChangeText={setNameInput}
                            placeholder="Full name"
                            placeholderTextColor="#71717A"
                            value={nameInput}
                          />
                        </View>

                        <View>
                          <Text className="mb-1.5 text-[11px] font-semibold text-[#A1A1AA]">
                            Email Address
                          </Text>
                          <TextInput
                            autoCapitalize="none"
                            autoCorrect={false}
                            className="h-11 rounded-xl border border-white/10 bg-[#151412] px-3.5 text-[14px] text-white"
                            keyboardType="email-address"
                            onChangeText={setEmailInput}
                            placeholder="you@example.com"
                            placeholderTextColor="#71717A"
                            value={emailInput}
                          />
                        </View>

                        <Pressable
                          disabled={profileBusy}
                          className="mt-1 h-11 items-center justify-center rounded-xl bg-[#FBBF24] active:opacity-85"
                          onPress={() => void handleSaveProfile()}>
                          {profileBusy ? (
                            <ActivityIndicator color="#080706" />
                          ) : (
                            <Text className="text-[12px] font-black tracking-[1.2px] text-[#080706]">
                              SAVE CHANGES
                            </Text>
                          )}
                        </Pressable>
                      </View>
                    ) : null}
                  </View>

                  <View className="mx-4 h-px bg-white/[0.07]" />

                  {/* Change Password Row */}
                  <View>
                    <Pressable
                      className="flex-row items-center px-4 py-4 active:bg-white/[0.03]"
                      onPress={() => {
                        setPasswordOpen((v) => !v);
                        setPasswordError(null);
                        setPasswordSuccess(null);
                      }}>
                      <KeyRound color="#FBBF24" size={18} strokeWidth={1.9} />
                      <View className="ml-4 flex-1">
                        <Text className="text-[14px] font-bold text-white">Change Password</Text>
                        <Text className="mt-0.5 text-[12px] text-[#8E8E93]">
                          Update your account security
                        </Text>
                      </View>
                      {passwordOpen ? (
                        <ChevronUp color="#FBBF24" size={18} />
                      ) : (
                        <ChevronDown color="#52525B" size={18} />
                      )}
                    </Pressable>

                    {passwordOpen ? (
                      <View className="gap-3.5 border-t border-white/[0.07] bg-[#0D0C0B] px-4 py-4">
                        {passwordError ? (
                          <View className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5">
                            <Text className="text-[12px] text-[#FCA5A5]">{passwordError}</Text>
                          </View>
                        ) : null}
                        {passwordSuccess ? (
                          <View className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5">
                            <Text className="text-[12px] text-[#86EFAC]">{passwordSuccess}</Text>
                          </View>
                        ) : null}

                        <View>
                          <Text className="mb-1.5 text-[11px] font-semibold text-[#A1A1AA]">
                            Current Password
                          </Text>
                          <TextInput
                            autoCapitalize="none"
                            autoCorrect={false}
                            className="h-11 rounded-xl border border-white/10 bg-[#151412] px-3.5 text-[14px] text-white"
                            onChangeText={setCurrentPassword}
                            placeholder="••••••••"
                            placeholderTextColor="#71717A"
                            secureTextEntry
                            value={currentPassword}
                          />
                        </View>

                        <View>
                          <Text className="mb-1.5 text-[11px] font-semibold text-[#A1A1AA]">
                            New Password
                          </Text>
                          <TextInput
                            autoCapitalize="none"
                            autoCorrect={false}
                            className="h-11 rounded-xl border border-white/10 bg-[#151412] px-3.5 text-[14px] text-white"
                            onChangeText={setNewPassword}
                            placeholder="Min. 8 characters"
                            placeholderTextColor="#71717A"
                            secureTextEntry
                            value={newPassword}
                          />
                        </View>

                        <View>
                          <Text className="mb-1.5 text-[11px] font-semibold text-[#A1A1AA]">
                            Confirm New Password
                          </Text>
                          <TextInput
                            autoCapitalize="none"
                            autoCorrect={false}
                            className="h-11 rounded-xl border border-white/10 bg-[#151412] px-3.5 text-[14px] text-white"
                            onChangeText={setConfirmPassword}
                            placeholder="Repeat new password"
                            placeholderTextColor="#71717A"
                            secureTextEntry
                            value={confirmPassword}
                          />
                        </View>

                        <Pressable
                          disabled={passwordBusy}
                          className="mt-1 h-11 items-center justify-center rounded-xl bg-[#FBBF24] active:opacity-85"
                          onPress={() => void handleChangePassword()}>
                          {passwordBusy ? (
                            <ActivityIndicator color="#080706" />
                          ) : (
                            <Text className="text-[12px] font-black tracking-[1.2px] text-[#080706]">
                              UPDATE PASSWORD
                            </Text>
                          )}
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                </View>
              </View>
            ) : null}

            {/* Activity Section */}
            <View className="mt-6">
              <Text className="mb-2.5 px-1 font-mono text-[10px] font-bold uppercase tracking-[2.2px] text-[#71717A]">
                ACTIVITY
              </Text>
              <View className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121110]">
                <Pressable
                  className="flex-row items-center px-4 py-4 active:bg-white/[0.03]"
                  onPress={() => router.push('/(tabs)/tickets')}>
                  <Ticket color="#FBBF24" size={18} strokeWidth={1.9} />
                  <View className="ml-4 flex-1">
                    <Text className="text-[14px] font-bold text-white">My Passes</Text>
                    <Text className="mt-0.5 text-[12px] text-[#8E8E93]">
                      {activePassesCount !== null && activePassesCount > 0
                        ? `${activePassesCount} active QR ${activePassesCount === 1 ? 'pass' : 'passes'} ready`
                        : 'Open QR e-tickets for stadium entry'}
                    </Text>
                  </View>
                  <ChevronRight color="#52525B" size={18} />
                </Pressable>

                <View className="mx-4 h-px bg-white/[0.07]" />

                <Pressable
                  className="flex-row items-center px-4 py-4 active:bg-white/[0.03]"
                  onPress={() => router.push('/favorites' as never)}>
                  <Heart color="#FBBF24" size={18} strokeWidth={1.9} />
                  <View className="ml-4 flex-1">
                    <Text className="text-[14px] font-bold text-white">Favorites</Text>
                    <Text className="mt-0.5 text-[12px] text-[#8E8E93]">
                      {favoritesCount !== null && favoritesCount > 0
                        ? `${favoritesCount} saved ${favoritesCount === 1 ? 'concert' : 'concerts'}`
                        : 'Concerts you bookmarked from Explore'}
                    </Text>
                  </View>
                  <ChevronRight color="#52525B" size={18} />
                </Pressable>

                <View className="mx-4 h-px bg-white/[0.07]" />

                <Pressable
                  className="flex-row items-center px-4 py-4 active:bg-white/[0.03]"
                  onPress={() => router.push('/orders')}>
                  <Receipt color="#FBBF24" size={18} strokeWidth={1.9} />
                  <View className="ml-4 flex-1">
                    <Text className="text-[14px] font-bold text-white">Order History</Text>
                    <Text className="mt-0.5 text-[12px] text-[#8E8E93]">
                      {ordersCount !== null && ordersCount > 0
                        ? `${ordersCount} ${ordersCount === 1 ? 'order' : 'orders'} recorded`
                        : 'Track Midtrans payments & invoices'}
                    </Text>
                  </View>
                  <ChevronRight color="#52525B" size={18} />
                </Pressable>
              </View>
            </View>

            {/* Sign Out */}
            {user ? (
              <Pressable
                className="mt-7 h-12 flex-row items-center justify-center rounded-xl border border-red-500/20 bg-red-500/[0.06] active:opacity-80"
                onPress={handleLogout}>
                <LogOut color="#F87171" size={16} strokeWidth={2} />
                <Text className="ml-2.5 text-[12px] font-bold tracking-[1px] text-[#FCA5A5]">
                  Sign Out
                </Text>
              </Pressable>
            ) : null}
          </Animated.View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
