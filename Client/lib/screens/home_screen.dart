import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:salomon_bottom_bar/salomon_bottom_bar.dart';
import '../config/colors.dart';
import '../providers/socket_provider.dart';
import '../providers/auth_provider.dart';
import '../providers/chat_provider.dart';
import '../providers/friend_provider.dart';
import 'tabs/chats_tab.dart';
import 'tabs/friends_tab.dart';
import 'tabs/find_friends_tab.dart';
import 'tabs/profile_tab.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({Key? key}) : super(key: key);

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _currentIndex = 0;

  @override
  void initState() {
    super.initState();
    _initializeSocket();
    _loadFriendRequestCount();
  }

  Future<void> _initializeSocket() async {
    final socketProvider = Provider.of<SocketProvider>(context, listen: false);
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    final chatProvider = Provider.of<ChatProvider>(context, listen: false);

    await socketProvider.initSocket();

    if (authProvider.user != null) {
      chatProvider.initializeChat(authProvider.user!.id);
    }
  }

  Future<void> _loadFriendRequestCount() async {
    final friendProvider = Provider.of<FriendProvider>(context, listen: false);
    await friendProvider.loadRequestCount();
  }

  @override
  void dispose() {
    final socketProvider = Provider.of<SocketProvider>(context, listen: false);
    socketProvider.disconnect();
    super.dispose();
  }

  void _navigateToTab(int index) {
    setState(() {
      _currentIndex = index;
    });
  }

  @override
  Widget build(BuildContext context) {
    final tabs = [
      ChatsTab(onNavigateToTab: _navigateToTab),
      const FriendsTab(),
      const FindFriendsTab(),
      const ProfileTab(),
    ];

    return Scaffold(
      body: tabs[_currentIndex],
      floatingActionButton: _currentIndex == 0
          ? FloatingActionButton.extended(
        onPressed: () {
          setState(() {
            _currentIndex = 2; // Navigate to Find Friends tab
          });
        },
        backgroundColor: AppColors.accent,
        icon: const Icon(Icons.edit, size: 18),
        label: const Text(
          'New Chat', style: TextStyle(fontSize: 14),
        ),
      )
          : null,
      bottomNavigationBar: Consumer<FriendProvider>(
        builder: (context, friendProvider, child) {
          return Container(
            decoration: BoxDecoration(
              color: const Color(0xFFDBEDE7), // soft warm contrast
              border: const Border(
                top: BorderSide(color: AppColors.divider, width: 0.8),
              ),
            ),
            child: SalomonBottomBar(
              currentIndex: _currentIndex,
              onTap: (index) {
                setState(() {
                  _currentIndex = index;
                });
              },
              selectedItemColor: AppColors.accent,
              unselectedItemColor: AppColors.textLight,
              items: [
                SalomonBottomBarItem(
                  icon: const Icon(Icons.chat_bubble_outline),
                  title: const Text('Chats'),
                  selectedColor: AppColors.accent,
                ),
                SalomonBottomBarItem(
                  icon: Stack(
                    children: [
                      const Icon(Icons.people_outline),
                      if (friendProvider.requestCount > 0)
                        Positioned(
                          right: 0,
                          top: 0,
                          child: Container(
                            padding: const EdgeInsets.all(4),
                            decoration: const BoxDecoration(
                              color: Colors.red,
                              shape: BoxShape.circle,
                            ),
                            constraints: const BoxConstraints(
                              minWidth: 16,
                              minHeight: 16,
                            ),
                            child: Text(
                              '${friendProvider.requestCount}',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 10,
                                fontWeight: FontWeight.bold,
                              ),
                              textAlign: TextAlign.center,
                            ),
                          ),
                        ),
                    ],
                  ),
                  title: const Text('Friends'),
                  selectedColor: AppColors.accent,
                ),
                SalomonBottomBarItem(
                  icon: const Icon(Icons.manage_search),
                  title: const Text('Find'),
                  selectedColor: AppColors.accent,
                ),
                SalomonBottomBarItem(
                  icon: const Icon(Icons.account_circle_rounded),
                  title: const Text('Profile'),
                  selectedColor: AppColors.accent,
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
