import React, { useState, useEffect, useCallback, useRef, useMemo, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  FlatList,
  Alert,
  ActivityIndicator,
  TextInput,
  Animated,
  PanResponder,
  Switch,
  ListRenderItem,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, NavigationProp } from '@react-navigation/native';
import { Task, SortOption, RootStackParamList } from './task';
import { database } from './database';
import { networkService, NetworkState } from './networkService';
import { syncService } from './syncService';

// 🔹 PAGINATION CONFIG
const ITEMS_PER_PAGE = 20;

const HomeScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [displayedTasks, setDisplayedTasks] = useState<Task[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('date-desc');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [stats, setStats] = useState({ total: 0, completed: 0, pending: 0 });

  const [isOnline, setIsOnline] = useState(true);
  const [networkType, setNetworkType] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [showNetworkBanner, setShowNetworkBanner] = useState(false);
  const bannerAnim = useState(new Animated.Value(-100))[0];

  const flatListRef = useRef<FlatList>(null);

  // 🔹 Initialize Database + Network Listener
  useEffect(() => {
    const initApp = async () => {
      try {
        await database.init();
        
        // 🔹 Batch all async operations at once
        const [loadedTasks, taskStats, initialState] = await Promise.all([
          database.getAllTasks(),
          database.getTaskCount(),
          networkService.getCurrentState()
        ]);
        
        // 🔹 Update all states together (single render cycle)
        setAllTasks(loadedTasks);
        setDisplayedTasks(loadedTasks.slice(0, ITEMS_PER_PAGE));
        setStats(taskStats);
        setIsOnline(initialState.isConnected);
        setNetworkType(initialState.type);
        
        const unsubscribe = networkService.subscribe(handleNetworkChange);
        networkService.initialize();
        
        // 🔹 Smooth transition with minimal delay
        setTimeout(() => setLoading(false), 150);
        
        return () => unsubscribe();
      } catch {
        setLoading(false);
        Alert.alert('Error', 'Failed to initialize app');
      }
    };
    initApp();
  }, []);

  const handleNetworkChange = useCallback(
    (state: NetworkState) => {
      const wasOffline = !isOnline;
      const isNowOnline = state.isConnected;
      setIsOnline(isNowOnline);
      setNetworkType(state.type);
      if (wasOffline !== !isNowOnline) showNetworkStatusBanner(isNowOnline);
      if (!wasOffline && isNowOnline) performSync();
    },
    [isOnline]
  );

  const showNetworkStatusBanner = (online: boolean) => {
    setShowNetworkBanner(true);
    Animated.sequence([
      Animated.timing(bannerAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
      Animated.delay(2000),
      Animated.timing(bannerAnim, { toValue: -100, duration: 300, useNativeDriver: true }),
    ]).start(() => setShowNetworkBanner(false));
  };

  const performSync = async () => {
    if (!isOnline) return Alert.alert('Offline', 'Cannot sync while offline');
    try {
      setIsSyncing(true);
      const success = await syncService.performSync();
      if (success) {
        await loadTasks();
        await loadStats();
      }
    } catch (e) {
      console.error('Sync error:', e);
    } finally {
      setIsSyncing(false);
    }
  };

  const loadTasks = useCallback(async () => {
    try {
      setLoading(true);
      const loadedTasks = await database.getAllTasks();
      setAllTasks(loadedTasks);
      setCurrentPage(1);
      setDisplayedTasks(loadedTasks.slice(0, ITEMS_PER_PAGE));
    } catch {
      Alert.alert('Error', 'Failed to load tasks');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadStats = useCallback(async () => {
    try {
      const taskStats = await database.getTaskCount();
      setStats(taskStats);
    } catch (e) {
      console.error('Error loading stats:', e);
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadTasks();
    await loadStats();
    if (isOnline) await performSync();
    setRefreshing(false);
  }, [loadTasks, loadStats, isOnline]);

  const handleSearch = useCallback(
    async (query: string) => {
      setSearchQuery(query);
      if (query.trim() === '') {
        await loadTasks();
        return;
      }
      try {
        const results = await database.searchTasks(query);
        setAllTasks(results);
        setCurrentPage(1);
        setDisplayedTasks(results.slice(0, ITEMS_PER_PAGE));
      } catch {
        Alert.alert('Error', 'Failed to search tasks');
      }
    },
    [loadTasks]
  );

  // 🔹 SORTED TASKS with useMemo (efficient!)
  const sortedTasks = useMemo((): Task[] => {
    const copy = [...allTasks];
    switch (sortBy) {
      case 'date-asc':
        return copy.sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
      case 'date-desc':
        return copy.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
      case 'status':
        return copy.sort((a, b) => (a.completed === b.completed ? 0 : a.completed ? 1 : -1));
      case 'title':
        return copy.sort((a, b) => a.title.localeCompare(b.title));
      default:
        return copy;
    }
  }, [allTasks, sortBy]);

  // 🔹 UPDATE displayed tasks when sort changes
  useEffect(() => {
    setDisplayedTasks(sortedTasks.slice(0, currentPage * ITEMS_PER_PAGE));
  }, [sortedTasks, currentPage]);

  // 🔹 INFINITE SCROLL - Load More
  const handleLoadMore = useCallback(() => {
    if (loadingMore || displayedTasks.length >= sortedTasks.length) return;
    
    setLoadingMore(true);
    const nextPage = currentPage + 1;
    const newItems = sortedTasks.slice(0, nextPage * ITEMS_PER_PAGE);
    
    setTimeout(() => {
      setDisplayedTasks(newItems);
      setCurrentPage(nextPage);
      setLoadingMore(false);
    }, 300);
  }, [loadingMore, displayedTasks.length, sortedTasks.length, currentPage, sortedTasks]);

  const toggleTaskCompletion = useCallback(async (task: Task) => {
    const updatedTask: Task = {
      ...task,
      completed: !task.completed,
      updatedAt: new Date().toISOString(),
    };
    const success = await database.updateTask(updatedTask);
    if (success) {
      await loadTasks();
      await loadStats();
      if (isOnline) syncService.addPendingChange(updatedTask);
    } else {
      Alert.alert('Error', 'Failed to update task');
    }
  }, [loadTasks, loadStats, isOnline]);

  const deleteTask = useCallback(async (taskId: string, title: string) => {
    Alert.alert('Delete Task', `Delete "${title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const success = await database.deleteTask(taskId);
          if (success) {
            await loadTasks();
            await loadStats();
          } else {
            Alert.alert('Error', 'Failed to delete task');
          }
        },
      },
    ]);
  }, [loadTasks, loadStats]);

  // 🔹 RENDER ITEM (optimized with useCallback)
  const renderItem: ListRenderItem<Task> = useCallback(
    ({ item }) => (
      <SwipeableTaskCard
        task={item}
        onToggle={toggleTaskCompletion}
        onDelete={deleteTask}
        onTap={() =>
          navigation.navigate('Detail', {
            id: item.id,
            title: item.title,
            description: item.description || '',
            completed: item.completed.toString(),
            createdAt: item.createdAt,
            updatedAt: item.updatedAt,
          })
        }
      />
    ),
    [toggleTaskCompletion, deleteTask, navigation]
  );

  // 🔹 KEY EXTRACTOR
  const keyExtractor = useCallback((item: Task) => item.id, []);

  // 🔹 EMPTY COMPONENT
  const renderEmptyComponent = useCallback(
    () => (
      <View style={styles.emptyState}>
        <Ionicons name="clipboard-outline" size={80} color="#d1d5db" />
        <Text style={styles.emptyStateTitle}>No tasks yet</Text>
        <Text style={styles.emptyStateText}>Tap + to add your first task</Text>
      </View>
    ),
    []
  );

  // 🔹 FOOTER (loading indicator)
  const renderFooter = useCallback(() => {
    if (!loadingMore) return null;
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color="#3b82f6" />
        <Text style={styles.footerLoaderText}>Loading more...</Text>
      </View>
    );
  }, [loadingMore]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text style={styles.loadingText}>Loading tasks...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

      {showNetworkBanner && (
        <Animated.View
          style={[
            styles.networkBanner,
            {
              backgroundColor: isOnline ? '#16a34a' : '#ef4444',
              transform: [{ translateY: bannerAnim }],
            },
          ]}
        >
          <Ionicons name={isOnline ? 'cloud-done' : 'cloud-offline'} size={20} color="#fff" />
          <Text style={styles.networkBannerText}>{isOnline ? 'Back Online' : 'You are Offline'}</Text>
        </Animated.View>
      )}

      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>Simple Task Manager</Text>
          <View style={styles.statusIndicator}>
            <Ionicons
              name={isOnline ? 'cloud-done' : 'cloud-offline'}
              size={20}
              color={isOnline ? '#16a34a' : '#ef4444'}
              style={{ marginTop: 2 }}
            />
            <Text style={[styles.statusText, { color: isOnline ? '#16a34a' : '#ef4444' }]}>
              {isOnline ? 'Online' : 'Offline'}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.statsContainer}>
        <View style={[styles.statCard, { backgroundColor: '#eff6ff' }]}>
          <Text style={styles.statNumber}>{stats.total}</Text>
          <Text style={styles.statLabel}>Total</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#f0fdf4' }]}>
          <Text style={[styles.statNumber, { color: '#16a34a' }]}>{stats.completed}</Text>
          <Text style={styles.statLabel}>Completed</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#fef3c7' }]}>
          <Text style={[styles.statNumber, { color: '#d97706' }]}>{stats.pending}</Text>
          <Text style={styles.statLabel}>Pending</Text>
        </View>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#9ca3af" style={{ marginRight: 8 }} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search tasks..."
          value={searchQuery}
          onChangeText={handleSearch}
          placeholderTextColor="#9ca3af"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => handleSearch('')}>
            <Ionicons name="close-circle" size={20} color="#9ca3af" />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.sortWrapper}>
        <TouchableOpacity
          style={styles.sortButton}
          onPress={() => setShowSortMenu(!showSortMenu)}
          activeOpacity={0.8}
        >
          <Ionicons name="filter" size={20} color="#6b7280" />
          <Text style={styles.sortButtonText}>
            {sortBy === 'date-desc'
              ? 'Newest First'
              : sortBy === 'date-asc'
              ? 'Oldest First'
              : sortBy === 'status'
              ? 'By Status'
              : 'By Title'}
          </Text>
          <Ionicons name={showSortMenu ? 'chevron-up' : 'chevron-down'} size={16} color="#6b7280" />
        </TouchableOpacity>

        {showSortMenu && (
          <View style={styles.sortMenu}>
            {[
              { label: 'Newest First', value: 'date-desc' },
              { label: 'Oldest First', value: 'date-asc' },
              { label: 'By Status', value: 'status' },
              { label: 'By Title', value: 'title' },
            ].map((opt) => (
              <TouchableOpacity
                key={opt.value}
                style={[styles.sortMenuItem, sortBy === opt.value && styles.sortMenuItemActive]}
                onPress={() => {
                  setSortBy(opt.value as SortOption);
                  setShowSortMenu(false);
                }}
              >
                <Text style={[styles.sortMenuText, sortBy === opt.value && styles.sortMenuTextActive]}>
                  {opt.label}
                </Text>
                {sortBy === opt.value && <Ionicons name="checkmark" size={20} color="#3b82f6" />}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* 🔹 FLATLIST with INFINITE SCROLL */}
      <FlatList
        ref={flatListRef}
        data={displayedTasks}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        ListEmptyComponent={renderEmptyComponent}
        ListFooterComponent={renderFooter}
        contentContainerStyle={styles.flatListContent}
        showsVerticalScrollIndicator={false}
        refreshing={refreshing}
        onRefresh={onRefresh}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.5}
        removeClippedSubviews={true}
        maxToRenderPerBatch={10}
        updateCellsBatchingPeriod={50}
        windowSize={21}
        initialNumToRender={10}
      />

      <TouchableOpacity style={styles.fab} onPress={() => navigation.navigate('Create')}>
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>
    </View>
  );
};

// 🔹 MEMOIZED CARD COMPONENT
interface SwipeableTaskCardProps {
  task: Task;
  onToggle: (task: Task) => void;
  onDelete: (taskId: string, title: string) => void;
  onTap: () => void;
}

const SwipeableTaskCard = memo<SwipeableTaskCardProps>(
  ({ task, onToggle, onDelete, onTap }) => {
    const translateX = useRef(new Animated.Value(0)).current;
    
    const panResponder = useRef(
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderMove: (_, g) => {
          if (g.dx < 0) translateX.setValue(g.dx);
        },
        onPanResponderRelease: (_, g) => {
          if (g.dx < -80) {
            Animated.spring(translateX, { toValue: -100, useNativeDriver: false }).start();
          } else {
            Animated.spring(translateX, { toValue: 0, useNativeDriver: false }).start();
          }
        },
      })
    ).current;

    return (
      <View style={styles.taskCardContainer}>
        <View style={styles.deleteBackground}>
          <TouchableOpacity
            onPress={() => onDelete(task.id, task.title)}
            style={styles.deleteBackgroundButton}
          >
            <Ionicons name="trash" size={22} color="#fff" />
            <Text style={styles.deleteBackgroundText}>Delete</Text>
          </TouchableOpacity>
        </View>

        <Animated.View
          style={[styles.taskCardWrapper, { transform: [{ translateX }] }]}
          {...panResponder.panHandlers}
        >
          <View style={styles.taskCard}>
            <Switch
              value={!!task.completed}
              onValueChange={() => onToggle(task)}
              trackColor={{ true: '#3b82f6', false: '#d1d5db' }}
            />
            <TouchableOpacity style={styles.taskInfo} onPress={onTap}>
              <Text style={[styles.taskTitle, task.completed ? styles.taskTitleCompleted : undefined]}>
                {task.title}
              </Text>
              {task.description ? (
                <Text
                  style={[styles.taskDescription, task.completed ? styles.taskDescriptionCompleted : undefined]}
                  numberOfLines={2}
                >
                  {task.description}
                </Text>
              ) : null}
              <Text style={styles.taskDate}>
                {new Date(task.createdAt).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.deleteIconButton} onPress={() => onDelete(task.id, task.title)}>
              <Ionicons name="trash-outline" size={22} color="#ef4444" />
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    );
  },
  (prevProps, nextProps) => {
    return (
      prevProps.task.id === nextProps.task.id &&
      prevProps.task.completed === nextProps.task.completed &&
      prevProps.task.title === nextProps.task.title &&
      prevProps.task.description === nextProps.task.description &&
      prevProps.task.updatedAt === nextProps.task.updatedAt
    );
  }
);

SwipeableTaskCard.displayName = 'SwipeableTaskCard';

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 16, color: '#6b7280' },
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 13,
    color: '#6b7280',
    fontWeight: '500',
  },
  networkBanner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: 12,
    zIndex: 10,
  },
  networkBannerText: { color: '#fff', fontSize: 14, fontWeight: '600', marginLeft: 8 },
  header: {
    backgroundColor: '#fff',
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 28, fontWeight: '700', color: '#1f2937' },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  searchInput: { flex: 1, fontSize: 15, color: '#1f2937' },
  sortWrapper: { marginHorizontal: 20, marginTop: 12, zIndex: 999, position: 'relative' },
  sortButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  sortButtonText: { fontSize: 15, color: '#374151', fontWeight: '500', flex: 1, marginLeft: 8 },
  sortMenu: {
    position: 'absolute',
    top: 50,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    elevation: 5,
    zIndex: 999,
  },
  sortMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  sortMenuItemActive: { backgroundColor: '#eff6ff' },
  sortMenuText: { fontSize: 15, color: '#374151' },
  sortMenuTextActive: { color: '#3b82f6', fontWeight: '600' },
  flatListContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 120,
  },
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80 },
  emptyStateTitle: { fontSize: 20, fontWeight: '600', color: '#374151', marginTop: 16 },
  emptyStateText: { fontSize: 15, color: '#6b7280', textAlign: 'center', paddingHorizontal: 40 },
  footerLoader: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  footerLoaderText: {
    marginTop: 8,
    fontSize: 14,
    color: '#6b7280',
  },
  taskCardContainer: {
    marginBottom: 16,
    minHeight: 90,
  },
  deleteBackground: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 100,
    backgroundColor: '#ef4444',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteBackgroundButton: { justifyContent: 'center', alignItems: 'center', gap: 4 },
  deleteBackgroundText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  taskCardWrapper: {
    width: '100%',
  },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  taskInfo: { flex: 1, marginLeft: 12 },
  deleteIconButton: {
    padding: 8,
    marginLeft: 8,
  },
  taskTitle: { fontSize: 16, fontWeight: '600', color: '#1f2937' },
  taskTitleCompleted: { textDecorationLine: 'line-through', color: '#9ca3af' },
  taskDescription: { fontSize: 14, color: '#6b7280', marginVertical: 4 },
  taskDescriptionCompleted: { color: '#9ca3af', textDecorationLine: 'line-through' },
  taskDate: { fontSize: 12, color: '#9ca3af' },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 30,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#3b82f6',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
});

export default HomeScreen;