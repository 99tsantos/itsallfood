import 'package:flutter/material.dart';

void main() {
  runApp(const ItsAllFoodApp());
}

class ItsAllFoodApp extends StatelessWidget {
  const ItsAllFoodApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'ItsAllFood',
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: Colors.green),
        useMaterial3: true,
      ),
      home: const HomeScreen(),
    );
  }
}

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _selectedIndex = 0;

  static const List<Widget> _screens = <Widget>[
    ShoppingListTab(),
    PantryTab(),
    RecipesTab(),
  ];

  void _onItemTapped(int index) {
    setState(() {
      _selectedIndex = index;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('ItsAllFood'),
        backgroundColor: Theme.of(context).colorScheme.primaryContainer,
      ),
      body: _screens[_selectedIndex],
      bottomNavigationBar: NavigationBar(
        selectedIndex: _selectedIndex,
        onDestinationSelected: _onItemTapped,
        destinations: const [
          NavigationDestination(icon: Icon(Icons.shopping_cart_outlined), label: 'Shopping'),
          NavigationDestination(icon: Icon(Icons.kitchen_outlined), label: 'Pantry'),
          NavigationDestination(icon: Icon(Icons.restaurant_menu_outlined), label: 'Recipes'),
        ],
      ),
    );
  }
}

class ShoppingListTab extends StatelessWidget {
  const ShoppingListTab({super.key});

  @override
  Widget build(BuildContext context) {
    final items = <String>['Bread', 'Cheese', 'Milk', 'Eggs'];

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text(
          'Shopping list',
          style: TextStyle(fontSize: 28, fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 16),
        ...items.map(
          (item) => Card(
            child: CheckboxListTile(
              value: false,
              title: Text(item),
              onChanged: (_) {},
            ),
          ),
        ),
      ],
    );
  }
}

class PantryTab extends StatelessWidget {
  const PantryTab({super.key});

  @override
  Widget build(BuildContext context) {
    final items = <String>['Bread', 'Tomatoes', 'Rice', 'Beans'];

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text(
          'Pantry',
          style: TextStyle(fontSize: 28, fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 16),
        ...items.map(
          (item) => ListTile(
            leading: const Icon(Icons.inventory_2_outlined),
            title: Text(item),
            trailing: const Icon(Icons.chevron_right),
          ),
        ),
      ],
    );
  }
}

class RecipesTab extends StatelessWidget {
  const RecipesTab({super.key});

  @override
  Widget build(BuildContext context) {
    final recipes = <String>['Avocado toast', 'Pasta primavera', 'Chicken wrap'];

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text(
          'Recipes',
          style: TextStyle(fontSize: 28, fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 16),
        ...recipes.map(
          (recipe) => Card(
            child: ListTile(
              title: Text(recipe),
              subtitle: const Text('Missing ingredients: 2'),
              trailing: const Icon(Icons.arrow_forward_ios),
            ),
          ),
        ),
      ],
    );
  }
}
